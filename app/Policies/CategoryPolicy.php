<?php

namespace App\Policies;

use App\Domain\Auth\AdminPermission;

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
}
