<?php

namespace App\Policies;

use App\Domain\Auth\AdminPermission;
use App\Models\Admin;
use App\Models\Category;
use App\Models\User;
use App\Policies\Concerns\AuthorizesAdmins;

/**
 * Admin panel only: customers are always denied.
 */
class CategoryPolicy
{
    use AuthorizesAdmins;

    public function viewAny(User|Admin $actor): bool
    {
        return $this->adminMay($actor, AdminPermission::ProductsView);
    }

    public function view(User|Admin $actor, Category $model): bool
    {
        return $this->adminMay($actor, AdminPermission::ProductsView);
    }

    public function create(User|Admin $actor): bool
    {
        return $this->adminMay($actor, AdminPermission::CatalogManage);
    }

    public function update(User|Admin $actor, Category $model): bool
    {
        return $this->adminMay($actor, AdminPermission::CatalogManage);
    }

    public function delete(User|Admin $actor, Category $model): bool
    {
        return $this->adminMay($actor, AdminPermission::CatalogManage);
    }
}
