<?php

namespace App\Actions\Admins;

use App\Domain\Auth\AdminAuditLog;
use App\Domain\Auth\AdminPermission;
use App\Enums\AdminAuditAction;
use App\Models\Admin;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/**
 * Owner-only (RolePolicy): what every staff account can do (SPEC §8: the owner decides exactly what
 * staff may do).
 */
final class UpdateStaffRolePermissions
{
    public function __construct(private AdminAuditLog $audit) {}

    /**
     * @param  list<AdminPermission>  $permissions
     */
    public function __invoke(Admin $actor, array $permissions): Role
    {
        $role = AdminPermission::staffRole();

        Gate::forUser($actor)->authorize('update', $role);

        $wanted = array_values(array_unique(array_map(
            fn (AdminPermission $permission): string => $permission->value,
            $permissions,
        )));
        $current = $role->permissions->pluck('name')->all();

        DB::transaction(function () use ($actor, $role, $wanted, $current): void {
            $role->syncPermissions($wanted);

            if (array_diff($wanted, $current) !== [] || array_diff($current, $wanted) !== []) {
                $this->audit->record($actor, null, AdminAuditAction::StaffRolePermissionsChanged, [
                    'granted' => array_values(array_diff($wanted, $current)),
                    'revoked' => array_values(array_diff($current, $wanted)),
                ]);
            }
        });

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        return $role;
    }
}
