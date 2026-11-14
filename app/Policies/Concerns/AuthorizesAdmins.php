<?php

namespace App\Policies\Concerns;

use App\Domain\Auth\AdminPermission;
use App\Models\Admin;
use App\Models\User;

/**
 * Policies receive either a customer (guard `web`) or an admin (guard `admin`). Admin checks go
 * straight to the permission table (never back through the Gate); inactive admins and the owner
 * are settled earlier in Gate::before.
 */
trait AuthorizesAdmins
{
    protected function adminMay(User|Admin $actor, AdminPermission $permission): bool
    {
        return $actor instanceof Admin
            && $actor->is_active
            && $actor->checkPermissionTo($permission->value, AdminPermission::GUARD);
    }
}
