<?php

namespace App\Policies;

use App\Domain\Auth\AdminPermission;
use App\Models\Admin;
use App\Models\SettingsAudit;
use App\Models\User;
use App\Policies\Concerns\AuthorizesAdmins;
use App\Policies\Concerns\DeniesBulkAndCopy;

class SettingsAuditPolicy
{
    use AuthorizesAdmins, DeniesBulkAndCopy;

    public function viewAny(User|Admin $actor): bool
    {
        return $this->adminMay($actor, AdminPermission::SettingsManage);
    }

    public function view(User|Admin $actor, SettingsAudit $audit): bool
    {
        return $this->viewAny($actor);
    }

    public function create(User|Admin $actor): bool
    {
        return false;
    }

    public function update(User|Admin $actor, SettingsAudit $audit): bool
    {
        return false;
    }

    public function delete(User|Admin $actor, SettingsAudit $audit): bool
    {
        return false;
    }
}
