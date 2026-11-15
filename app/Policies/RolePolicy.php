<?php

namespace App\Policies;

use App\Models\Admin;
use App\Models\User;
use App\Policies\Concerns\AuthorizesAdmins;
use App\Policies\Concerns\DeniesBulkAndCopy;
use Spatie\Permission\Models\Role;

/**
 * Roles (e.g. the shared `staff` role) are owner-only: editing one grants permissions to everybody holding it.
 */
class RolePolicy
{
    use AuthorizesAdmins, DeniesBulkAndCopy;

    public function viewAny(User|Admin $actor): bool
    {
        return $this->isOwner($actor);
    }

    public function view(User|Admin $actor, Role $model): bool
    {
        return $this->isOwner($actor);
    }

    public function create(User|Admin $actor): bool
    {
        return $this->isOwner($actor);
    }

    public function update(User|Admin $actor, Role $model): bool
    {
        return $this->isOwner($actor);
    }

    public function delete(User|Admin $actor, Role $model): bool
    {
        return $this->isOwner($actor);
    }
}
