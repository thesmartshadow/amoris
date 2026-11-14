<?php

namespace App\Policies;

use App\Domain\Auth\AdminPermission;
use App\Models\Admin;
use App\Models\Banner;
use App\Models\User;
use App\Policies\Concerns\AuthorizesAdmins;

/**
 * Admin panel only: customers are always denied.
 */
class BannerPolicy
{
    use AuthorizesAdmins;

    public function viewAny(User|Admin $actor): bool
    {
        return $this->adminMay($actor, AdminPermission::ContentManage);
    }

    public function view(User|Admin $actor, Banner $model): bool
    {
        return $this->adminMay($actor, AdminPermission::ContentManage);
    }

    public function create(User|Admin $actor): bool
    {
        return $this->adminMay($actor, AdminPermission::ContentManage);
    }

    public function update(User|Admin $actor, Banner $model): bool
    {
        return $this->adminMay($actor, AdminPermission::ContentManage);
    }

    public function delete(User|Admin $actor, Banner $model): bool
    {
        return $this->adminMay($actor, AdminPermission::ContentManage);
    }
}
