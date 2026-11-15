<?php

namespace App\Policies;

use App\Domain\Auth\AdminPermission;
use App\Models\Admin;
use App\Models\OrderStatusHistory;
use App\Models\User;
use App\Policies\Concerns\AuthorizesAdmins;
use App\Policies\Concerns\DeniesBulkAndCopy;

/**
 * The status trail is append-only, written by the order Actions.
 */
class OrderStatusHistoryPolicy
{
    use AuthorizesAdmins, DeniesBulkAndCopy;

    public function viewAny(User|Admin $actor): bool
    {
        return $this->adminMay($actor, AdminPermission::OrdersView);
    }

    public function view(User|Admin $actor, OrderStatusHistory $model): bool
    {
        return $this->adminMay($actor, AdminPermission::OrdersView);
    }

    public function create(User|Admin $actor): bool
    {
        return false;
    }

    public function update(User|Admin $actor, OrderStatusHistory $model): bool
    {
        return false;
    }

    public function delete(User|Admin $actor, OrderStatusHistory $model): bool
    {
        return false;
    }
}
