<?php

namespace App\Actions\Orders;

use App\Domain\Orders\Exceptions\IllegalOrderChange;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\Admin;
use App\Models\Order;
use App\Models\OrderStatusHistory;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * Records that the cash was collected (payments.update, separate from handling orders). Payment
 * status is independent of the order status, except that a cancelled order is never paid.
 */
final class MarkOrderPaid
{
    /**
     * @throws IllegalOrderChange
     */
    public function __invoke(Admin $actor, Order $order): Order
    {
        Gate::forUser($actor)->authorize('markPaid', $order);

        return DB::transaction(function () use ($actor, $order): Order {
            /** @var Order $locked */
            $locked = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

            if ($locked->payment_status === PaymentStatus::Paid) {
                return $locked;
            }

            if ($locked->status === OrderStatus::Cancelled) {
                throw IllegalOrderChange::because('A cancelled order cannot be marked paid.');
            }

            $locked->forceFill(['payment_status' => PaymentStatus::Paid, 'paid_at' => now()])->save();

            $history = new OrderStatusHistory;
            $history->forceFill([
                'order_id' => $locked->id,
                'from_status' => $locked->status,
                'to_status' => $locked->status,
                'admin_id' => $actor->id,
                'note' => __('admin.orders.history.paid'),
            ])->save();

            $order->setRawAttributes($locked->getAttributes(), sync: true);

            return $locked;
        });
    }
}
