<?php

namespace App\Policies;

use App\Domain\Auth\AdminPermission;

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
}
