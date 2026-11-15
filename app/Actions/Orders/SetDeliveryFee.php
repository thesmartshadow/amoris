<?php

namespace App\Actions\Orders;

use App\Domain\Orders\Exceptions\IllegalOrderChange;
use App\Models\Admin;
use App\Models\Order;
use App\Models\OrderStatusHistory;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use InvalidArgumentException;

/**
 * Sets (or corrects) the delivery fee of an open order once it is known — e.g. agreed by phone
 * (DOMAIN.md §4). Total = subtotal + fee is recomputed on the server; a history entry records it.
 */
final class SetDeliveryFee
{
    public const int MAX_FEE = 1_000_000;

    /**
     * @throws IllegalOrderChange
     */
    public function __invoke(Admin $actor, Order $order, int $fee): Order
    {
        Gate::forUser($actor)->authorize('update', $order);

        if ($fee < 0 || $fee > self::MAX_FEE) {
            throw new InvalidArgumentException('Delivery fee must be between 0 and '.self::MAX_FEE.'.');
        }

        return DB::transaction(function () use ($actor, $order, $fee): Order {
            /** @var Order $locked */
            $locked = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

            if ($locked->status->isTerminal()) {
                throw IllegalOrderChange::because('The delivery fee of a completed or cancelled order cannot change.');
            }

            if ($locked->delivery_fee === $fee) {
                return $locked;
            }

            $previous = $locked->delivery_fee;
            $locked->forceFill(['delivery_fee' => $fee, 'total' => $locked->subtotal + $fee])->save();

            $history = new OrderStatusHistory;
            $history->forceFill([
                'order_id' => $locked->id,
                'from_status' => $locked->status,
                'to_status' => $locked->status,
                'admin_id' => $actor->id,
                'note' => __('admin.orders.history.fee_set', [
                    'from' => $previous === null ? '—' : number_format($previous),
                    'to' => number_format($fee),
                ]),
            ])->save();

            $order->setRawAttributes($locked->getAttributes(), sync: true);

            return $locked;
        });
    }
}
