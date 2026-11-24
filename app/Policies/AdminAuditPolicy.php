<?php

namespace App\Policies;

use App\Models\Admin;
use App\Models\AdminAudit;
use App\Models\User;
use App\Policies\Concerns\AuthorizesAdmins;
use App\Policies\Concerns\DeniesBulkAndCopy;

/** The admin accounts' audit trail: read by owners only, written only by AdminAuditLog. */
class AdminAuditPolicy
{
    use AuthorizesAdmins, DeniesBulkAndCopy;

    public function viewAny(User|Admin $actor): bool
    {
        return $this->isOwner($actor);
    }

    public function view(User|Admin $actor, AdminAudit $audit): bool
    {
        return $this->viewAny($actor);
    }

    public function create(User|Admin $actor): bool
    {
        return false;
    }

    public function update(User|Admin $actor, AdminAudit $audit): bool
    {
        return false;
    }

    public function delete(User|Admin $actor, AdminAudit $audit): bool
    {
        return false;
    }
}
