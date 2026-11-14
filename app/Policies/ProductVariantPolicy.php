<?php

namespace App\Policies;

use App\Domain\Auth\AdminPermission;
use App\Models\Admin;
use App\Models\ProductVariant;
use App\Models\User;
use App\Policies\Concerns\AuthorizesAdmins;

/**
 * Admin panel only: customers are always denied.
 */
class ProductVariantPolicy
{
    use AuthorizesAdmins;

    public function viewAny(User|Admin $actor): bool
    {
        return $this->adminMay($actor, AdminPermission::ProductsView);
    }

    public function view(User|Admin $actor, ProductVariant $model): bool
    {
        return $this->adminMay($actor, AdminPermission::ProductsView);
    }

    public function create(User|Admin $actor): bool
    {
        return $this->adminMay($actor, AdminPermission::ProductsUpdate);
    }

    public function update(User|Admin $actor, ProductVariant $model): bool
    {
        return $this->adminMay($actor, AdminPermission::ProductsUpdate);
    }

    public function delete(User|Admin $actor, ProductVariant $model): bool
    {
        return $this->adminMay($actor, AdminPermission::ProductsDelete);
    }

    /** Stock goes through StockLedger; this gates who may call it from the panel. */
    public function updateStock(User|Admin $actor, ProductVariant $model): bool
    {
        return $this->adminMay($actor, AdminPermission::StockUpdate);
    }
}
