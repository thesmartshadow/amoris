<?php

namespace App\Domain\Orders;

use App\Domain\Catalog\Exceptions\InsufficientStock;
use App\Domain\Catalog\StockLedger;
use App\Enums\StockMovementReason;
use App\Models\Admin;
use App\Models\Order;
use App\Models\OrderItem;
use DateTimeInterface;

/**
 * The one place an order's stock is deducted or restored (DOMAIN §3), shared by staff
 * transitions and the customer's own cancel. Callers hold the order row's lock; the
 * `stock_deducted_at` / `stock_restored_at` stamps make each step happen at most once.
 */
final class OrderStock
{
    public function __construct(private StockLedger $ledger) {}

    /**
     * @throws InsufficientStock
     */
    public function deduct(Order $order, StockMovementReason $reason, ?Admin $admin, DateTimeInterface $now): void
    {
        if ($order->stock_deducted_at !== null) {
            return;
        }

        $this->ledger->apply($this->deltas($order, -1), $reason, $order, $admin);
        $order->forceFill(['stock_deducted_at' => $now]);
    }

    public function restore(Order $order, ?Admin $admin, DateTimeInterface $now): void
    {
        if ($order->stock_deducted_at === null || $order->stock_restored_at !== null) {
            return;
        }

        $this->ledger->apply($this->deltas($order, 1), StockMovementReason::OrderCancelled, $order, $admin);
        $order->forceFill(['stock_restored_at' => $now]);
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
