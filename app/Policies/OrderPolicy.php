<?php

namespace App\Policies;

use App\Domain\Auth\AdminPermission;
use App\Enums\OrderStatus;
use App\Models\Admin;
use App\Models\Order;
use App\Models\User;
use App\Policies\Concerns\AuthorizesAdmins;
use App\Policies\Concerns\DeniesBulkAndCopy;

/**
 * Customers see and cancel only their own orders; nobody deletes an order (the owner bypass
 * excludes delete — see AppServiceProvider).
 */
class OrderPolicy
{
    use AuthorizesAdmins, DeniesBulkAndCopy;

    public function viewAny(User|Admin $actor): bool
    {
        return $actor instanceof User || $this->adminMay($actor, AdminPermission::OrdersView);
    }

    public function view(User|Admin $actor, Order $order): bool
    {
        if ($actor instanceof User) {
            return $order->user_id === $actor->id;
        }

        return $this->adminMay($actor, AdminPermission::OrdersView);
    }

    /** Status changes, delivery fee, notes (staff and owner). */
    public function update(User|Admin $actor, Order $order): bool
    {
        return $this->adminMay($actor, AdminPermission::OrdersUpdate);
    }

    public function cancel(User|Admin $actor, Order $order): bool
    {
        if ($actor instanceof User) {
            return $order->user_id === $actor->id && $order->customerMayCancel();
        }

        return $order->status->canTransitionTo(OrderStatus::Cancelled)
            && $this->adminMay($actor, AdminPermission::OrdersUpdate);
    }

    /** Recording collected cash is separate from handling the order. */
    public function markPaid(User|Admin $actor, Order $order): bool
    {
        return $this->adminMay($actor, AdminPermission::PaymentsUpdate);
    }

    /** Correcting a wrong "paid" record is the owner's call only (P04 owner decision). */
    public function unmarkPaid(User|Admin $actor, Order $order): bool
    {
        return $this->isOwner($actor);
    }

    public function delete(User|Admin $actor, Order $order): bool
    {
        return false;
    }

    public function restore(User|Admin $actor, Order $order): bool
    {
        return false;
    }

    public function forceDelete(User|Admin $actor, Order $order): bool
    {
        return false;
    }

    /** Orders are placed by customers through checkout only. */
    public function create(User|Admin $actor): bool
    {
        return false;
    }
}
