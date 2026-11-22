<?php

namespace App\Domain\Auth;

use App\Enums\AdminAuditAction;
use App\Enums\AdminRole;
use App\Models\Admin;
use App\Models\AdminAudit;
use App\Notifications\AdminSecurityNotice;
use Illuminate\Support\Facades\Notification;

/**
 * The admin accounts' audit trail (P09): every create/update/role/permission/delete and every MFA
 * change. `$actor` null = run from the server console (amoris:admin-mfa-reset). Details hold field
 * names and non-secret values only — a password change is recorded as `password` in `fields`.
 */
final class AdminAuditLog
{
    /** Changes that weaken an account's sign-in: every active owner gets an e-mail (audit S12). */
    private const array NOTIFY_OWNERS = [
        AdminAuditAction::MfaDisabled,
        AdminAuditAction::MfaReset,
        AdminAuditAction::MfaRecoveryCodeUsed,
    ];

    /**
     * @param  array<string, mixed>  $details
     */
    public function record(?Admin $actor, ?Admin $admin, AdminAuditAction $action, array $details = []): AdminAudit
    {
        $audit = new AdminAudit;
        $audit->forceFill([
            'actor_id' => $actor?->getKey(),
            'admin_id' => $admin?->exists ? $admin->getKey() : null,
            'admin_email' => $admin?->email,
            'action' => $action,
            'details' => $details === [] ? null : $details,
        ])->save();

        if ($admin !== null && in_array($action, self::NOTIFY_OWNERS, true)) {
            $owners = Admin::query()->where('role', AdminRole::Owner)->where('is_active', true)->get();
            Notification::send($owners, (new AdminSecurityNotice($action, $admin->email))->locale(config('app.admin_locale', 'ar')));
        }

        return $audit;
    }
}
