<?php

namespace App\Actions\Orders;

use App\Domain\Orders\Exceptions\IllegalOrderChange;
use App\Domain\Orders\OrderStock;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\Order;
use App\Models\OrderStatusHistory;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * A customer cancels their own order (SPEC §6, DOMAIN §2, setting `orders.customer_cancel_until`).
 * The order row is locked and re-read, so the rule is checked against the state at this moment
 * and against the policy snapshotted at placement (never today's setting). A paid order is never
 * cancelled. Stock comes back exactly once through OrderStock; the history row names the customer
 * (no admin).
 */
final class CancelOrder
{
    public function __construct(private OrderStock $stock) {}

    /**
     * @throws IllegalOrderChange
     */
    public function __invoke(User $customer, Order $order): Order
    {
        return DB::transaction(function () use ($customer, $order): Order {
            /** @var Order $locked */
            $locked = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

            if ($locked->user_id !== $customer->id) {
                throw IllegalOrderChange::because('Not this customer\'s order.');
            }

            $from = $locked->status;

            if (! $locked->customerMayCancel() || ! $from->canTransitionTo(OrderStatus::Cancelled)) {
                throw IllegalOrderChange::transition($from, OrderStatus::Cancelled);
            }

            if ($locked->payment_status === PaymentStatus::Paid) {
                throw IllegalOrderChange::because('A paid order cannot be cancelled.');
            }

            $now = now();
            $locked->forceFill(['status' => OrderStatus::Cancelled, 'cancelled_at' => $now, 'cancel_reason' => null]);
            $this->stock->restore($locked, null, $now);
            $locked->save();

            $history = new OrderStatusHistory;
            $history->forceFill([
                'order_id' => $locked->id,
                'from_status' => $from,
                'to_status' => OrderStatus::Cancelled,
                'admin_id' => null,
                'user_id' => $customer->id,
                'note' => null,
            ])->save();

            $order->setRawAttributes($locked->getAttributes(), sync: true);

            return $locked;
        });
    }
}
