<?php

namespace App\Actions\Orders;

use App\Domain\Catalog\Exceptions\InsufficientStock;
use App\Domain\Catalog\StockLedger;
use App\Domain\Orders\Exceptions\IllegalOrderChange;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\StockDeductionMode;
use App\Enums\StockMovementReason;
use App\Models\Admin;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusHistory;
use DateTimeInterface;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * Staff moves an order along the lifecycle (DOMAIN.md §2). The order row is locked first and its
 * state re-read, the transition is checked against OrderStatus (the only transition table), stock
 * follows the order's own rules_snapshot (never today's setting), and every change writes history.
 *
 * - confirm: in on_confirm mode, deducts stock now (fails with InsufficientStock — staff call the customer)
 * - cancel: restores stock exactly once if it was deducted
 */
final class TransitionOrder
{
    public function __construct(private StockLedger $ledger) {}

    /**
     * @throws IllegalOrderChange
     * @throws InsufficientStock
     */
    public function __invoke(Admin $actor, Order $order, OrderStatus $to, ?string $note = null): Order
    {
        Gate::forUser($actor)->authorize($to === OrderStatus::Cancelled ? 'cancel' : 'update', $order);

        $note = $note !== null && trim($note) !== '' ? trim($note) : null;

        return DB::transaction(function () use ($actor, $order, $to, $note): Order {
            /** @var Order $locked */
            $locked = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();
            $from = $locked->status;

            if (! $from->canTransitionTo($to)) {
                throw IllegalOrderChange::transition($from, $to);
            }

            // Collected cash and a cancelled, restocked order cannot both be true (P03 audit F2).
            if ($to === OrderStatus::Cancelled && $locked->payment_status === PaymentStatus::Paid) {
                throw IllegalOrderChange::because('A paid order cannot be cancelled.');
            }

            $now = now();

            match ($to) {
                OrderStatus::Confirmed => $this->confirm($locked, $actor, $now),
                OrderStatus::Preparing => $locked->forceFill(['preparing_at' => $now]),
                OrderStatus::Completed => $locked->forceFill(['completed_at' => $now]),
                OrderStatus::Cancelled => $this->cancel($locked, $actor, $now, $note),
                OrderStatus::New => throw IllegalOrderChange::transition($from, $to),
            };

            $locked->forceFill(['status' => $to])->save();

            $history = new OrderStatusHistory;
            $history->forceFill([
                'order_id' => $locked->id,
                'from_status' => $from,
                'to_status' => $to,
                'admin_id' => $actor->id,
                'note' => $note,
            ])->save();

            $order->setRawAttributes($locked->getAttributes(), sync: true);

            return $locked;
        });
    }

    private function confirm(Order $order, Admin $actor, DateTimeInterface $now): void
    {
        $order->forceFill(['confirmed_at' => $now]);

        if ($order->rules_snapshot->stockDeduction === StockDeductionMode::OnConfirm && $order->stock_deducted_at === null) {
            $this->ledger->apply($this->deltas($order, -1), StockMovementReason::OrderConfirmed, $order, $actor);
            $order->forceFill(['stock_deducted_at' => $now]);
        }
    }

    private function cancel(Order $order, Admin $actor, DateTimeInterface $now, ?string $reason): void
    {
        $order->forceFill(['cancelled_at' => $now, 'cancel_reason' => $reason]);

        if ($order->stock_deducted_at !== null && $order->stock_restored_at === null) {
            $this->ledger->apply($this->deltas($order, 1), StockMovementReason::OrderCancelled, $order, $actor);
            $order->forceFill(['stock_restored_at' => $now]);
        }
    }

    /**
     * Per-variant quantity of the order, signed. Lines whose size no longer exists are skipped.
     *
     * @return array<int, int>
     */
    private function deltas(Order $order, int $sign): array
    {
        $deltas = [];

        OrderItem::query()->where('order_id', $order->id)->whereNotNull('variant_id')->get(['variant_id', 'qty'])
            ->each(function (OrderItem $item) use (&$deltas, $sign): void {
                $variantId = (int) $item->variant_id;
                $deltas[$variantId] = ($deltas[$variantId] ?? 0) + $sign * $item->qty;
            });

        return $deltas;
    }
}
