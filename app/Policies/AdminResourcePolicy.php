<?php

namespace App\Policies;

use App\Domain\Auth\AdminPermission;
use App\Models\Admin;
use App\Models\User;
use App\Policies\Concerns\AuthorizesAdmins;
use Illuminate\Database\Eloquent\Model;

/**
 * Panel-only resources (catalog, content, delivery areas): every ability maps to one permission,
 * customers are always denied. No soft deletes, so restore / force delete are always false.
 */
abstract class AdminResourcePolicy
{
    use AuthorizesAdmins;

    abstract protected function viewPermission(): AdminPermission;

    abstract protected function createPermission(): AdminPermission;

    abstract protected function updatePermission(): AdminPermission;

    abstract protected function deletePermission(): AdminPermission;

    public function viewAny(User|Admin $actor): bool
    {
        return $this->adminMay($actor, $this->viewPermission());
    }

    public function view(User|Admin $actor, Model $model): bool
    {
        return $this->adminMay($actor, $this->viewPermission());
    }

    public function create(User|Admin $actor): bool
    {
        return $this->adminMay($actor, $this->createPermission());
    }

    public function replicate(User|Admin $actor, Model $model): bool
    {
        return $this->adminMay($actor, $this->createPermission());
    }

    public function update(User|Admin $actor, Model $model): bool
    {
        return $this->adminMay($actor, $this->updatePermission());
    }

    public function reorder(User|Admin $actor): bool
    {
        return $this->adminMay($actor, $this->updatePermission());
    }

    public function delete(User|Admin $actor, Model $model): bool
    {
        return $this->adminMay($actor, $this->deletePermission());
    }

    public function deleteAny(User|Admin $actor): bool
    {
        return $this->adminMay($actor, $this->deletePermission());
    }

    public function restore(User|Admin $actor, Model $model): bool
    {
        return false;
    }

    public function restoreAny(User|Admin $actor): bool
    {
        return false;
    }

    public function forceDelete(User|Admin $actor, Model $model): bool
    {
        return false;
    }

    public function forceDeleteAny(User|Admin $actor): bool
    {
        return false;
    }
}
