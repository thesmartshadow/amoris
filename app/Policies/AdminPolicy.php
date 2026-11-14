<?php

namespace App\Policies;

use App\Domain\Auth\AdminPermission;
use App\Enums\AdminRole;
use App\Models\Admin;
use App\Models\User;
use App\Policies\Concerns\AuthorizesAdmins;

/**
 * Admin accounts and their permissions. Nobody can delete or demote the account they are signed
 * in with, and only an owner edits an owner.
 */
class AdminPolicy
{
    use AuthorizesAdmins;

    public function viewAny(User|Admin $actor): bool
    {
        return $this->adminMay($actor, AdminPermission::AdminsManage);
    }

    public function view(User|Admin $actor, Admin $admin): bool
    {
        return $this->adminMay($actor, AdminPermission::AdminsManage);
    }

    public function create(User|Admin $actor): bool
    {
        return $this->adminMay($actor, AdminPermission::AdminsManage);
    }

    public function update(User|Admin $actor, Admin $admin): bool
    {
        return $admin->role !== AdminRole::Owner && $this->adminMay($actor, AdminPermission::AdminsManage);
    }

    public function delete(User|Admin $actor, Admin $admin): bool
    {
        return $admin->role !== AdminRole::Owner
            && $actor->isNot($admin)
            && $this->adminMay($actor, AdminPermission::AdminsManage);
    }
}
