<?php

namespace App\Actions\Admins;

use App\Domain\Auth\AdminPermission;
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
    /**
     * @param  list<AdminPermission>  $permissions
     */
    public function __invoke(Admin $actor, array $permissions): Role
    {
        $role = AdminPermission::staffRole();

        Gate::forUser($actor)->authorize('update', $role);

        DB::transaction(fn () => $role->syncPermissions(array_values(array_unique(array_map(
            fn (AdminPermission $permission): string => $permission->value,
            $permissions,
        )))));

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        return $role;
    }
}
