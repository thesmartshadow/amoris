<?php

namespace App\Models;

use App\Domain\Auth\AdminAuditLog;
use App\Domain\Auth\AdminDeviceTrust;
use App\Domain\Auth\AdminPermission;
use App\Enums\AdminAuditAction;
use App\Enums\AdminRole;
use Database\Factories\AdminFactory;
use Filament\Auth\MultiFactor\App\Concerns\InteractsWithAppAuthentication;
use Filament\Auth\MultiFactor\App\Concerns\InteractsWithAppAuthenticationRecovery;
use Filament\Auth\MultiFactor\App\Contracts\HasAppAuthentication;
use Filament\Auth\MultiFactor\App\Contracts\HasAppAuthenticationRecovery;
use Filament\Facades\Filament;
use Filament\Models\Contracts\FilamentUser;
use Filament\Panel;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use LogicException;
use SensitiveParameter;
use Spatie\Permission\Traits\HasRoles;

/**
 * Store staff and owner accounts. Separate table and `admin` guard: a customer
 * (App\Models\User, guard `web`) can never authenticate into the panel.
 *
 * @property int $id
 * @property string $name
 * @property string $email
 * @property string $password
 * @property AdminRole $role
 * @property bool $is_active
 * @property bool $mfa_required set by an owner on a staff account (owners always need MFA)
 * @property int $device_epoch revocation counter: remembered devices and sessions made under another value are void (P10a)
 * @property string|null $app_authentication_secret
 * @property array<string>|null $app_authentication_recovery_codes
 * @property string|null $remember_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['name', 'email', 'password', 'is_active'])]
#[Hidden(['password', 'remember_token'])]
class Admin extends Authenticatable implements FilamentUser, HasAppAuthentication, HasAppAuthenticationRecovery
{
    /** @use HasFactory<AdminFactory> */
    use HasFactory, HasRoles, InteractsWithAppAuthentication, InteractsWithAppAuthenticationRecovery, Notifiable {
        InteractsWithAppAuthentication::saveAppAuthenticationSecret as private storeAppAuthenticationSecret;
        InteractsWithAppAuthenticationRecovery::saveAppAuthenticationRecoveryCodes as private storeAppAuthenticationRecoveryCodes;
    }

    /** Spatie permissions live on the `admin` guard. */
    protected string $guard_name = 'admin';

    /**
     * P10a: the column default, also on a model not read back from the database yet.
     *
     * @var array<string, mixed>
     */
    protected $attributes = ['device_epoch' => 0];

    /**
     * The owner holds every permission; staff hold what their roles/direct grants give them.
     * `role` is not fillable: only the owner changes it (AdminPolicy::changeRole), via forceFill.
     */
    public function holds(AdminPermission $permission): bool
    {
        if (! $this->is_active) {
            return false;
        }

        return $this->role === AdminRole::Owner
            || $this->checkPermissionTo($permission->value, AdminPermission::GUARD);
    }

    /**
     * P09: owners must use an authenticator app; staff only when an owner requires it for them.
     */
    public function mustUseMultiFactor(): bool
    {
        return $this->role === AdminRole::Owner || $this->mfa_required;
    }

    public function hasMultiFactor(): bool
    {
        return filled($this->app_authentication_secret);
    }

    /** Set when an app was enrolled in this request: its first recovery codes are part of the set-up. */
    private bool $enrollingMultiFactor = false;

    /** Set by MfaEnrolmentCode::consume when the e-mailed enrolment code was used in this request. */
    private bool $enrolmentProofAccepted = false;

    /**
     * @internal MfaEnrolmentCode only: the e-mailed code was used up, one secret may be bound now.
     */
    public function acceptEnrolmentProof(): void
    {
        $this->enrolmentProofAccepted = true;
    }

    /**
     * Filament's set-up / disable actions land here: the change is written to the audit trail.
     * P10a: a new secret is accepted only right after the e-mailed enrolment code was used up —
     * whatever screen or code path calls this, a password alone never binds an app.
     */
    public function saveAppAuthenticationSecret(#[SensitiveParameter] ?string $secret): void
    {
        if (filled($secret) && ! $this->enrolmentProofAccepted) {
            throw new LogicException('An authenticator app is bound only with the e-mailed enrolment code (MfaEnrolmentCode).');
        }

        $this->enrolmentProofAccepted = false;
        $had = $this->hasMultiFactor();
        $this->storeAppAuthenticationSecret($secret);

        if ($had !== filled($secret)) {
            $this->enrollingMultiFactor = ! $had;
            $this->audit($had ? AdminAuditAction::MfaDisabled : AdminAuditAction::MfaEnabled);
        }
    }

    /**
     * New codes (set-up, regenerate) or one code fewer (a recovery code was used to sign in —
     * also the last one, which leaves none: re-audit R6).
     *
     * @param  ?array<string>  $codes
     */
    public function saveAppAuthenticationRecoveryCodes(#[SensitiveParameter] ?array $codes): void
    {
        $before = $this->app_authentication_recovery_codes ?? [];
        $this->storeAppAuthenticationRecoveryCodes($codes);

        if ($codes === null) {
            return;
        }

        $used = $before !== [] && count($codes) === count($before) - 1 && array_diff($codes, $before) === [];
        $setUp = $this->enrollingMultiFactor;
        $this->enrollingMultiFactor = false;

        if ($used) {
            $this->audit(AdminAuditAction::MfaRecoveryCodeUsed, ['left' => count($codes)]);
        } elseif ($codes !== [] && ! $setUp && ($before !== [] || $this->hasMultiFactor())) {
            // new codes for an app already in use (also after every old code was used)
            $this->audit(AdminAuditAction::MfaRecoveryCodesRegenerated);
        }
    }

    /**
     * @param  array<string, mixed>  $details
     */
    private function audit(AdminAuditAction $action, array $details = []): void
    {
        $actor = Filament::auth()->user();

        app(AdminAuditLog::class)->record($actor instanceof self ? $actor : $this, $this, $action, $details);
    }

    /**
     * P10a: voids every remembered device, "remember me" cookie and other panel session of the
     * account (AdminDeviceTrust) — saved by the caller. A fresh random non-zero value, never derived
     * from the (possibly stale) loaded one: two revocations racing with a sign-in between them can
     * never write the value that sign-in recorded (automated review of 86f62ac).
     */
    public function revokeDevices(): void
    {
        do {
            $epoch = random_int(1, 2_147_483_647);
        } while ($epoch === (int) $this->getOriginal('device_epoch'));

        $this->device_epoch = $epoch;
        $this->setRememberToken(Str::random(60));
    }

    /**
     * P10a: a new password or a change of authenticator (set-up, removal, server reset) revokes
     * the account's devices and sessions, whatever code path saves it; the admin who made the change
     * keeps the session they made it in.
     */
    protected static function booted(): void
    {
        static::saving(function (Admin $admin): void {
            if ($admin->exists && $admin->isDirty(['password', 'app_authentication_secret']) && ! $admin->isDirty('device_epoch')) {
                $admin->revokeDevices();
            }
        });

        static::saved(function (Admin $admin): void {
            if ($admin->wasChanged('device_epoch')) {
                app(AdminDeviceTrust::class)->keepCurrentSession($admin);
            }
        });
    }

    public function canAccessPanel(Panel $panel): bool
    {
        return $panel->getId() === 'admin' && $this->is_active;
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'password' => 'hashed',
            'role' => AdminRole::class,
            'is_active' => 'boolean',
            'mfa_required' => 'boolean',
            'device_epoch' => 'integer',
        ];
    }
}
