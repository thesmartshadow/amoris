<?php

namespace App\Actions\Orders;

use App\Enums\PaymentStatus;
use App\Models\Admin;
use App\Models\Order;
use App\Models\OrderStatusHistory;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use InvalidArgumentException;

/**
 * Owner-only correction of a wrong "cash collected" record. The reason is mandatory and kept in the
 * status history; afterwards the order follows the normal rules again (an unpaid order may be
 * cancelled).
 */
final class UnmarkOrderPaid
{
    public const int MAX_REASON = 500;

    /**
     * @throws InvalidArgumentException when the reason is empty or too long
     */
    public function __invoke(Admin $actor, Order $order, string $reason): Order
    {
        Gate::forUser($actor)->authorize('unmarkPaid', $order);

        $reason = trim($reason);

        if ($reason === '' || mb_strlen($reason) > self::MAX_REASON) {
            throw new InvalidArgumentException('A reason of 1–'.self::MAX_REASON.' characters is required.');
        }

        return DB::transaction(function () use ($actor, $order, $reason): Order {
            /** @var Order $locked */
            $locked = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

            if ($locked->payment_status !== PaymentStatus::Paid) {
                return $locked;
            }

            $locked->forceFill(['payment_status' => PaymentStatus::Unpaid, 'paid_at' => null])->save();

            $history = new OrderStatusHistory;
            $history->forceFill([
                'order_id' => $locked->id,
                'from_status' => $locked->status,
                'to_status' => $locked->status,
                'admin_id' => $actor->id,
                'note' => __('admin.orders.history.unpaid', ['reason' => $reason]),
            ])->save();

            $order->setRawAttributes($locked->getAttributes(), sync: true);

            return $locked;
        });
    }
}
