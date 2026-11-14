<?php

namespace App\Policies;

use App\Domain\Auth\AdminPermission;
use App\Models\Admin;
use App\Models\Governorate;
use App\Models\User;
use App\Policies\Concerns\AuthorizesAdmins;

/**
 * Admin panel only: customers are always denied.
 */
class GovernoratePolicy
{
    use AuthorizesAdmins;

    public function viewAny(User|Admin $actor): bool
    {
        return $this->adminMay($actor, AdminPermission::GovernoratesManage);
    }

    public function view(User|Admin $actor, Governorate $model): bool
    {
        return $this->adminMay($actor, AdminPermission::GovernoratesManage);
    }

    public function create(User|Admin $actor): bool
    {
        return $this->adminMay($actor, AdminPermission::GovernoratesManage);
    }

    public function update(User|Admin $actor, Governorate $model): bool
    {
        return $this->adminMay($actor, AdminPermission::GovernoratesManage);
    }

    public function delete(User|Admin $actor, Governorate $model): bool
    {
        return $this->adminMay($actor, AdminPermission::GovernoratesManage);
    }
}
