<?php

namespace App\Policies;

use App\Domain\Auth\AdminPermission;
use App\Models\Admin;
use App\Models\OrderItem;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;

class ProductVariantPolicy extends AdminResourcePolicy
{
    protected function viewPermission(): AdminPermission
    {
        return AdminPermission::ProductsView;
    }

    protected function createPermission(): AdminPermission
    {
        return AdminPermission::ProductsUpdate;
    }

    protected function updatePermission(): AdminPermission
    {
        return AdminPermission::ProductsUpdate;
    }

    protected function deletePermission(): AdminPermission
    {
        return AdminPermission::ProductsDelete;
    }

    public function delete(User|Admin $actor, Model $model): bool
    {
        return parent::delete($actor, $model)
            && ! OrderItem::query()->where('variant_id', $model->getKey())->exists();
    }

    public function deleteAny(User|Admin $actor): bool
    {
        return false;
    }

    /** Stock goes through StockLedger; this gates who may call it from the panel. */
    public function updateStock(User|Admin $actor, ProductVariant $variant): bool
    {
        return $this->adminMay($actor, AdminPermission::StockUpdate);
    }
}
