<?php

namespace App\Policies;

use App\Domain\Auth\AdminPermission;
use App\Models\Admin;
use App\Models\StockMovement;
use App\Models\User;
use App\Policies\Concerns\AuthorizesAdmins;
use App\Policies\Concerns\DeniesBulkAndCopy;

/**
 * The ledger is append-only: readable by stock handlers, never edited or deleted.
 */
class StockMovementPolicy
{
    use AuthorizesAdmins, DeniesBulkAndCopy;

    public function viewAny(User|Admin $actor): bool
    {
        return $this->adminMay($actor, AdminPermission::StockUpdate) || $this->adminMay($actor, AdminPermission::ProductsView);
    }

    public function view(User|Admin $actor, StockMovement $movement): bool
    {
        return $this->viewAny($actor);
    }

    public function create(User|Admin $actor): bool
    {
        return false;
    }

    public function update(User|Admin $actor, StockMovement $movement): bool
    {
        return false;
    }

    public function delete(User|Admin $actor, StockMovement $movement): bool
    {
        return false;
    }
}
