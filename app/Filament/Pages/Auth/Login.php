<?php

namespace App\Filament\Pages\Auth;

use App\Domain\Auth\AccountSignInLimit;
use App\Domain\Auth\AdminAuditLog;
use App\Domain\Auth\AdminDeviceTrust;
use App\Enums\AdminAuditAction;
use App\Filament\Auth\RememberedDeviceChallenge;
use App\Models\Admin;
use DanHarrin\LivewireRateLimiting\Exceptions\TooManyRequestsException;
use Filament\Auth\Http\Responses\Contracts\LoginResponse;
use Filament\Auth\MultiFactor\MultiFactorChallenge;
use Filament\Auth\Pages\Login as BaseLogin;
use Filament\Forms\Components\Checkbox;
use Filament\Schemas\Schema;
use Filament\Support\Components\Attributes\Unexposed;
use Illuminate\Support\Arr;
use Illuminate\Validation\ValidationException;

/**
 * P09: Filament limits sign-in to 5 calls a minute per address; on top of it (AccountSignInLimit):
 * - the password step: the per-address budget per account, and the account-wide one only for
 *   accounts without an authenticator app (re-audit R2: for the others the code is the barrier,
 *   so strangers cannot lock the owner out with wrong passwords);
 * - the code step: every wrong code or recovery code is counted, audited, refused after 10 an hour,
 *   and the owners are e-mailed at the 5th (re-audit R1: Filament fires no Failed event there).
 * P10a: "remember this device for 30 days" under the code (AdminDeviceTrust); a remembered browser
 * of the same account skips the code step after the password (RememberedDeviceChallenge).
 */
class Login extends BaseLogin
{
    public function authenticate(): ?LoginResponse
    {
        $limit = app(AccountSignInLimit::class);
        $address = (string) request()->ip();
        $challenged = $this->getUserUndertakingMultiFactorAuthentication();

        // the password limits always apply to the submitted email, also while a code is pending
        // (the form may carry another account's email than the pending challenge)
        $email = $this->data['email'] ?? null;

        if (is_string($email) && $email !== '') {
            $enrolled = Admin::query()->where('email', $email)->first()?->hasMultiFactor() ?? false;

            if ($limit->tooMany('admin', $email, $address, accountWide: ! $enrolled)) {
                return $this->refuse($limit->availableIn('admin', $email, $address), $address);
            }
        }

        if ($challenged instanceof Admin && $limit->tooManyCodes($challenged->id)) {
            return $this->refuse($limit->codesAvailableIn($challenged->id), $address);
        }

        $rememberDevice = (bool) data_get($this->data, 'multiFactor.rememberDevice', false);

        try {
            $response = parent::authenticate();

            // only after a real code step that signed this very account in
            if ($response !== null && $rememberDevice && $challenged instanceof Admin && auth('admin')->id() === $challenged->id) {
                app(AdminDeviceTrust::class)->remember($challenged);
                app(AdminAuditLog::class)->record($challenged, $challenged, AdminAuditAction::DeviceRemembered, ['days' => AdminDeviceTrust::DAYS]);
            }

            return $response;
        } catch (ValidationException $e) {
            $codeRefused = collect(array_keys($e->errors()))->contains(fn (string $key): bool => str_starts_with($key, 'data.multiFactor'));

            if ($challenged instanceof Admin && $codeRefused) {
                $failures = $limit->codeFailed($challenged->id);
                $audit = app(AdminAuditLog::class);
                $audit->record(null, $challenged, AdminAuditAction::MfaChallengeFailed, ['failures' => $failures]);

                if ($failures === AccountSignInLimit::MFA_NOTIFY_AT) {
                    $audit->notifyOwners(AdminAuditAction::MfaChallengeFailed, $challenged);
                }
            }

            throw $e;
        }
    }

    protected function getMultiFactorChallenge(): MultiFactorChallenge
    {
        return RememberedDeviceChallenge::make();
    }

    /** Filament's challenge form plus "remember this device" (unticked by default). */
    #[Unexposed]
    public function defaultMultiFactorChallengeForm(Schema $schema): Schema
    {
        return $schema
            ->components(function (): array {
                $user = $this->getUserUndertakingMultiFactorAuthentication();

                if (! $user) {
                    return [];
                }

                return [
                    ...Arr::wrap($this->getMultiFactorProviderFormComponent()),
                    ...$this->getMultiFactorChallenge()->getChallengeSchemaComponents($user),
                    Checkbox::make('rememberDevice')
                        ->label(__('admin.mfa_device.remember', ['days' => AdminDeviceTrust::DAYS]))
                        ->helperText(__('admin.mfa_device.remember_help')),
                ];
            })
            ->statePath('data.multiFactor');
    }

    private function refuse(int $seconds, string $address): null
    {
        $this->getRateLimitedNotification(new TooManyRequestsException(static::class, 'authenticate', $address, $seconds))?->send();

        return null;
    }
}
