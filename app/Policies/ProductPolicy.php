<?php

namespace App\Policies;

use App\Domain\Auth\AdminPermission;
use App\Models\Admin;
use App\Models\OrderItem;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;

class ProductPolicy extends AdminResourcePolicy
{
    protected function viewPermission(): AdminPermission
    {
        return AdminPermission::ProductsView;
    }

    protected function createPermission(): AdminPermission
    {
        return AdminPermission::ProductsCreate;
    }

    protected function updatePermission(): AdminPermission
    {
        return AdminPermission::ProductsUpdate;
    }

    protected function deletePermission(): AdminPermission
    {
        return AdminPermission::ProductsDelete;
    }

    /** A product that was ever ordered is hidden, never deleted (order lines keep pointing at it). */
    public function delete(User|Admin $actor, Model $model): bool
    {
        return parent::delete($actor, $model)
            && ! OrderItem::query()->where('product_id', $model->getKey())->exists();
    }

    /** Bulk delete would bypass the per-product order check. */
    public function deleteAny(User|Admin $actor): bool
    {
        return false;
    }
}
