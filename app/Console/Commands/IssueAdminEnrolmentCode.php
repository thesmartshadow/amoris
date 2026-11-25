<?php

namespace App\Console\Commands;

use App\Domain\Auth\AdminAuditLog;
use App\Domain\Auth\MfaEnrolmentCode;
use App\Enums\AdminAuditAction;
use App\Models\Admin;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

/**
 * P10a fallback when e-mail does not work yet (first staging sign-in before mail DNS, mail outage):
 * prints a one-time authenticator set-up code for one admin account on the server console. Shell
 * access is the proof of identity, as for amoris:admin-mfa-reset. Same rules as the e-mailed code
 * (10 minutes, single use, 5 wrong tries); it replaces any code already sent. Audited.
 */
#[Signature('amoris:admin-mfa-enrol-code {email : The admin account\'s email}')]
#[Description('Print a one-time authenticator set-up code for an admin account (when e-mail is not working)')]
class IssueAdminEnrolmentCode extends Command
{
    public function handle(MfaEnrolmentCode $codes, AdminAuditLog $audit): int
    {
        $email = mb_strtolower(trim((string) $this->argument('email')));
        $admin = Admin::query()->whereRaw('lower(email) = ?', [$email])->first();

        if ($admin === null || ! $admin->is_active) {
            $this->error('No active admin account with this email.');

            return self::FAILURE;
        }

        if ($admin->hasMultiFactor()) {
            $this->error('This account already has an authenticator app (amoris:admin-mfa-reset removes it).');

            return self::FAILURE;
        }

        $code = $codes->issue($admin);
        $audit->record(null, $admin, AdminAuditAction::MfaEnrolmentCodeSent, ['via' => 'console']);

        $this->line("Set-up code for {$admin->email}: {$code}");
        $this->line('Valid for '.MfaEnrolmentCode::TTL_MINUTES.' minutes, once. Type it in the first step of "Set up authenticator app".');

        return self::SUCCESS;
    }
}
