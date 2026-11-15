<?php

namespace App\Policies;

use App\Domain\Auth\AdminPermission;
use App\Models\Admin;
use App\Models\Product;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;

class BrandPolicy extends AdminResourcePolicy
{
    protected function viewPermission(): AdminPermission
    {
        return AdminPermission::ProductsView;
    }

    protected function createPermission(): AdminPermission
    {
        return AdminPermission::CatalogManage;
    }

    protected function updatePermission(): AdminPermission
    {
        return AdminPermission::CatalogManage;
    }

    protected function deletePermission(): AdminPermission
    {
        return AdminPermission::CatalogManage;
    }

    /** Products restrict brand deletion in the database; answer it before the click. */
    public function delete(User|Admin $actor, Model $model): bool
    {
        return parent::delete($actor, $model)
            && ! Product::query()->where('brand_id', $model->getKey())->exists();
    }

    public function deleteAny(User|Admin $actor): bool
    {
        return false;
    }
}
