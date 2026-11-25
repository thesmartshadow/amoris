<?php

namespace App\Console\Commands;

use App\Domain\Auth\AccountSignInLimit;
use App\Domain\Auth\AdminAuditLog;
use App\Domain\Auth\MfaEnrolmentCode;
use App\Enums\AdminAuditAction;
use App\Models\Admin;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;

/**
 * P09, last resort: an owner who lost both the authenticator phone and every recovery code. Run on
 * the server only (shell access is the proof of identity); removes the account's app and codes,
 * drops its "remember me" token, sets a new password unless --keep-password (which also ends its
 * other sessions) and writes `mfa_reset` to the audit trail. The
 * account must enrol a new app at its next sign-in (owners, staff with the requirement on) — with a
 * code e-mailed to its address (P10a; amoris:admin-mfa-enrol-code prints one when mail is down).
 * The app change also voids its remembered devices and other sessions (Admin::booted).
 */
#[Signature('amoris:admin-mfa-reset {email : The admin account\'s email} {--keep-password : Keep the current password (default: set a new one, asked here, hidden, which signs the account out everywhere)} {--force : Do not ask for confirmation}')]
#[Description('Remove the authenticator app and recovery codes of one admin account (lost phone and codes)')]
class ResetAdminMultiFactor extends Command
{
    public function handle(AdminAuditLog $audit): int
    {
        $email = mb_strtolower(trim((string) $this->argument('email')));
        $admin = Admin::query()->whereRaw('lower(email) = ?', [$email])->first();

        if ($admin === null) {
            $this->error('No admin account with this email.');

            return self::FAILURE;
        }

        if (! $admin->hasMultiFactor()) {
            // still useful: an account kept out by strangers' wrong passwords is let in again
            app(AccountSignInLimit::class)->clear('admin', $admin->email);
            $this->info('This account has no authenticator app; its sign-in limit was cleared.');

            return self::SUCCESS;
        }

        if (! $this->option('force') && ! $this->confirm("Remove the authenticator app and recovery codes of {$admin->email}?")) {
            return self::FAILURE;
        }

        $password = null;

        // re-audit R7: a new password by default — whoever holds the old one must not be the next
        // to enrol an app; --keep-password only when the password is certainly still private
        if (! $this->option('keep-password')) {
            $password = (string) $this->secret('New password for this account');
            $validator = Validator::make(['password' => $password], ['password' => ['required', Password::defaults()]]);

            if ($validator->fails()) {
                $this->error((string) $validator->errors()->first('password'));

                return self::FAILURE;
            }
        }

        DB::transaction(function () use ($admin, $audit, $password): void {
            $admin->forceFill([
                'app_authentication_secret' => null,
                'app_authentication_recovery_codes' => null,
                'remember_token' => null,
                // a new password hash ends the account's other sessions (AuthenticateSession)
                ...($password !== null ? ['password' => $password] : []),
            ])->save();
            $audit->record(null, $admin, AdminAuditAction::MfaReset, ['by' => 'console', 'new_password' => $password !== null]);
            app(AccountSignInLimit::class)->clear('admin', $admin->email);
            app(MfaEnrolmentCode::class)->forget($admin);
        });

        $this->info("Done. {$admin->email} must set up a new authenticator app at the next sign-in.");

        return self::SUCCESS;
    }
}
