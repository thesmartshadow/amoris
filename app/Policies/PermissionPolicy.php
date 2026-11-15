<?php

namespace App\Policies;

use App\Models\Admin;
use App\Models\User;
use App\Policies\Concerns\AuthorizesAdmins;
use App\Policies\Concerns\DeniesBulkAndCopy;
use Spatie\Permission\Models\Permission;

/**
 * Permission records are owner-only (they are seeded from AdminPermission).
 */
class PermissionPolicy
{
    use AuthorizesAdmins, DeniesBulkAndCopy;

    public function viewAny(User|Admin $actor): bool
    {
        return $this->isOwner($actor);
    }

    public function view(User|Admin $actor, Permission $model): bool
    {
        return $this->isOwner($actor);
    }

    public function create(User|Admin $actor): bool
    {
        return $this->isOwner($actor);
    }

    public function update(User|Admin $actor, Permission $model): bool
    {
        return $this->isOwner($actor);
    }

    public function delete(User|Admin $actor, Permission $model): bool
    {
        return $this->isOwner($actor);
    }
}
