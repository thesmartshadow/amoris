<?php

namespace App\Policies\Concerns;

use App\Domain\Auth\AdminPermission;
use App\Enums\AdminRole;
use App\Models\Admin;
use App\Models\User;

/**
 * Policies receive either a customer (guard `web`) or an admin (guard `admin`). Admin checks go
 * straight to Admin::holds() (never back through the Gate): inactive admins hold nothing, the
 * owner holds every permission, and the policy's structural rules still apply to both.
 */
trait AuthorizesAdmins
{
    protected function adminMay(User|Admin $actor, AdminPermission $permission): bool
    {
        return $actor instanceof Admin && $actor->holds($permission);
    }

    protected function isOwner(User|Admin $actor): bool
    {
        return $actor instanceof Admin && $actor->is_active && $actor->role === AdminRole::Owner;
    }
}
