<?php

namespace Database\Seeders;

use App\Domain\Auth\AdminPermission;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/**
 * Creates every admin permission and the `staff` role with the operational defaults. Idempotent:
 * the staff role is only given its defaults when it is first created, so the owner's later changes
 * to it are kept.
 */
class PermissionSeeder extends Seeder
{
    public function run(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        foreach (AdminPermission::cases() as $permission) {
            Permission::findOrCreate($permission->value, AdminPermission::GUARD);
        }

        $role = Role::query()->firstOrCreate(['name' => AdminPermission::STAFF_ROLE, 'guard_name' => AdminPermission::GUARD]);

        if ($role->wasRecentlyCreated) {
            $role->syncPermissions(array_map(fn (AdminPermission $permission) => $permission->value, AdminPermission::STAFF_DEFAULTS));
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
}
