<?php

namespace App\Listeners;

use App\Domain\Auth\AdminAuditLog;
use App\Domain\Auth\AdminDeviceTrust;
use App\Enums\AdminAuditAction;
use App\Filament\Auth\RememberedDeviceChallenge;
use App\Models\Admin;
use Illuminate\Auth\Events\Failed;
use Illuminate\Auth\Events\Login;

/**
 * P09 (audit S13): admin sign-ins (guard `admin`) and wrong passwords for an existing admin account
 * go to the account change log. Unknown emails are not recorded (no typo'd addresses kept).
 * P10a: a sign-in from a remembered device (code step skipped) says so; the session is stamped with
 * the account's revocation counter so an owner's "sign out all devices" can end it (AdminDeviceTrust).
 */
final class AuditAdminSignIns
{
    public function __construct(private AdminAuditLog $audit) {}

    public function handleLogin(Login $event): void
    {
        if ($event->guard === 'admin' && $event->user instanceof Admin) {
            $details = ['remember' => $event->remember];

            if (request()->attributes->get(RememberedDeviceChallenge::REQUEST_ATTRIBUTE) === true) {
                $details['trusted_device'] = true;
            }

            $this->audit->record($event->user, $event->user, AdminAuditAction::SignedIn, $details);
            app(AdminDeviceTrust::class)->stampSession($event->user, request());
        }
    }

    public function handleFailed(Failed $event): void
    {
        if ($event->guard === 'admin' && $event->user instanceof Admin) {
            $this->audit->record(null, $event->user, AdminAuditAction::SignInFailed);
        }
    }
}
