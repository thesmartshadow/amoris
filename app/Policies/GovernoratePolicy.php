<?php

namespace App\Policies;

use App\Domain\Auth\AdminPermission;

class GovernoratePolicy extends AdminResourcePolicy
{
    protected function viewPermission(): AdminPermission
    {
        return AdminPermission::GovernoratesManage;
    }

    protected function createPermission(): AdminPermission
    {
        return AdminPermission::GovernoratesManage;
    }

    protected function updatePermission(): AdminPermission
    {
        return AdminPermission::GovernoratesManage;
    }

    protected function deletePermission(): AdminPermission
    {
        return AdminPermission::GovernoratesManage;
    }
}
