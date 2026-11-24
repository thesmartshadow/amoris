<?php

namespace App\Listeners;

use App\Domain\Auth\AdminAuditLog;
use App\Enums\AdminAuditAction;
use App\Models\Admin;
use Illuminate\Auth\Events\Failed;
use Illuminate\Auth\Events\Login;

/**
 * P09 (audit S13): admin sign-ins (guard `admin`) and wrong passwords for an existing admin account
 * go to the account change log. Unknown emails are not recorded (no typo'd addresses kept).
 */
final class AuditAdminSignIns
{
    public function __construct(private AdminAuditLog $audit) {}

    public function handleLogin(Login $event): void
    {
        if ($event->guard === 'admin' && $event->user instanceof Admin) {
            $this->audit->record($event->user, $event->user, AdminAuditAction::SignedIn, ['remember' => $event->remember]);
        }
    }

    public function handleFailed(Failed $event): void
    {
        if ($event->guard === 'admin' && $event->user instanceof Admin) {
            $this->audit->record(null, $event->user, AdminAuditAction::SignInFailed);
        }
    }
}
