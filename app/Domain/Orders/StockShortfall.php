<?php

namespace App\Domain\Orders;

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Models\OrderItem;

/**
 * An `on_confirm` order still waiting for confirmation whose lines ask for more than today's stock
 * (Ali, P07 §12.2): staff see it before they call the customer. Computed when the page renders
 * from the order lines and the current stock — no stored state. Orders whose stock was already
 * deducted (on_place, or confirmed) are never short.
 */
final class StockShortfall
{
    /**
     * @return list<array{name: string, size: int, qty: int, stock: int}>
     */
    public static function lines(Order $order): array
    {
        if ($order->status !== OrderStatus::New || $order->stock_deducted_at !== null) {
            return [];
        }

        $order->loadMissing('items.variant:id,stock');
        $locale = app()->getLocale();

        return array_values($order->items
            ->filter(fn (OrderItem $item): bool => $item->variant === null || $item->qty > $item->variant->stock)
            ->map(fn (OrderItem $item): array => [
                'name' => (string) ($item->product_name_snapshot[$locale] ?? reset($item->product_name_snapshot)),
                'size' => $item->size_ml,
                'qty' => $item->qty,
                'stock' => $item->variant->stock ?? 0,
            ])
            ->all());
    }

    public static function isShort(Order $order): bool
    {
        return self::lines($order) !== [];
    }
}
