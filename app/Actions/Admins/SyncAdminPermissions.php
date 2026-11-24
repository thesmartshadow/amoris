<?php

namespace App\Actions\Admins;

use App\Domain\Auth\AdminAuditLog;
use App\Domain\Auth\AdminPermission;
use App\Enums\AdminAuditAction;
use App\Models\Admin;
use Illuminate\Support\Facades\Gate;

/**
 * Sets an admin's direct (extra) permissions on top of the shared staff role. Every permission
 * that changes — granted or revoked — must be one the actor holds (AdminPolicy::grantPermission).
 */
final class SyncAdminPermissions
{
    public function __construct(private AdminAuditLog $audit) {}

    /**
     * @param  list<AdminPermission>  $permissions
     */
    public function __invoke(Admin $actor, Admin $admin, array $permissions): void
    {
        $current = $admin->getDirectPermissions()->pluck('name')->all();
        $wanted = array_values(array_unique(array_map(fn (AdminPermission $permission) => $permission->value, $permissions)));
        $changed = [...array_diff($wanted, $current), ...array_diff($current, $wanted)];

        foreach ($changed as $name) {
            $permission = AdminPermission::tryFrom($name);

            if ($permission !== null) {
                Gate::forUser($actor)->authorize('grantPermission', [$admin, $permission]);
            }
        }

        if ($changed !== []) {
            $admin->syncPermissions($wanted);
            $this->audit->record($actor, $admin, AdminAuditAction::PermissionsChanged, [
                'granted' => array_values(array_diff($wanted, $current)),
                'revoked' => array_values(array_diff($current, $wanted)),
            ]);
        }
    }
}
