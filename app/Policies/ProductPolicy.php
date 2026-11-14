<?php

namespace App\Policies;

use App\Domain\Auth\AdminPermission;
use App\Models\Admin;
use App\Models\Product;
use App\Models\User;
use App\Policies\Concerns\AuthorizesAdmins;

/**
 * Admin panel only: customers are always denied.
 */
class ProductPolicy
{
    use AuthorizesAdmins;

    public function viewAny(User|Admin $actor): bool
    {
        return $this->adminMay($actor, AdminPermission::ProductsView);
    }

    public function view(User|Admin $actor, Product $model): bool
    {
        return $this->adminMay($actor, AdminPermission::ProductsView);
    }

    public function create(User|Admin $actor): bool
    {
        return $this->adminMay($actor, AdminPermission::ProductsCreate);
    }

    public function update(User|Admin $actor, Product $model): bool
    {
        return $this->adminMay($actor, AdminPermission::ProductsUpdate);
    }

    public function delete(User|Admin $actor, Product $model): bool
    {
        return $this->adminMay($actor, AdminPermission::ProductsDelete);
    }
}
