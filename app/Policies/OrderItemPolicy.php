<?php

namespace App\Policies;

use App\Domain\Auth\AdminPermission;
use App\Models\Admin;
use App\Models\OrderItem;
use App\Models\User;
use App\Policies\Concerns\AuthorizesAdmins;
use App\Policies\Concerns\DeniesBulkAndCopy;

/**
 * Order lines are a snapshot: readable with the order, written only by the order Actions.
 */
class OrderItemPolicy
{
    use AuthorizesAdmins, DeniesBulkAndCopy;

    public function viewAny(User|Admin $actor): bool
    {
        return $this->adminMay($actor, AdminPermission::OrdersView);
    }

    public function view(User|Admin $actor, OrderItem $model): bool
    {
        return $this->adminMay($actor, AdminPermission::OrdersView);
    }

    public function create(User|Admin $actor): bool
    {
        return false;
    }

    public function update(User|Admin $actor, OrderItem $model): bool
    {
        return false;
    }

    public function delete(User|Admin $actor, OrderItem $model): bool
    {
        return false;
    }
}
