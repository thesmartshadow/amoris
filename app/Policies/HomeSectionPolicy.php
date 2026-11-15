<?php

namespace App\Policies;

use App\Domain\Auth\AdminPermission;

class HomeSectionPolicy extends AdminResourcePolicy
{
    protected function viewPermission(): AdminPermission
    {
        return AdminPermission::ContentManage;
    }

    protected function createPermission(): AdminPermission
    {
        return AdminPermission::ContentManage;
    }

    protected function updatePermission(): AdminPermission
    {
        return AdminPermission::ContentManage;
    }

    protected function deletePermission(): AdminPermission
    {
        return AdminPermission::ContentManage;
    }
}
