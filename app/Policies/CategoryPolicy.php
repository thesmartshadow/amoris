<?php

namespace App\Policies;

use App\Domain\Auth\AdminPermission;
use App\Models\Admin;
use App\Models\Category;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;

class CategoryPolicy extends AdminResourcePolicy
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

    /** Sub-categories restrict deletion in the database; answer it before the click. */
    public function delete(User|Admin $actor, Model $model): bool
    {
        return parent::delete($actor, $model)
            && ! Category::query()->where('parent_id', $model->getKey())->exists();
    }

    public function deleteAny(User|Admin $actor): bool
    {
        return false;
    }
}
