<?php

namespace App\Domain\Catalog;

use App\Domain\Catalog\Exceptions\InsufficientStock;
use App\Enums\StockMovementReason;
use App\Models\Admin;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\StockMovement;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

/**
 * The only writer of `product_variants.stock`. Each change locks the parent product rows, then the
 * variant rows, both in id order — the product_variants trigger updates the product row, so every
 * stock or variant write path must take product locks first or concurrent checkouts deadlock. Then
 * it updates stock and appends a stock_movements row, all in one transaction. Σ delta per variant always equals its stock; products.price_from / in_stock follow
 * through the product_variants trigger inside the same transaction.
 */
final class StockLedger
{
    /**
     * Apply several deltas at once (e.g. all lines of an order). Nothing is written if any line
     * would go below zero.
     *
     * @param  array<int, int>  $deltas  variant id => delta (≠ 0)
     * @return list<StockMovement>
     *
     * @throws InsufficientStock
     */
    public function apply(array $deltas, StockMovementReason $reason, ?Order $order = null, ?Admin $admin = null, ?string $note = null): array
    {
        $deltas = array_filter($deltas, fn (int $delta) => $delta !== 0);

        if ($deltas === []) {
            return [];
        }

        return DB::transaction(function () use ($deltas, $reason, $order, $admin, $note): array {
            $productIds = ProductVariant::query()->whereKey(array_keys($deltas))->distinct()->orderBy('product_id')->pluck('product_id')->all();
            Product::query()->whereKey($productIds)->orderBy('id')->lockForUpdate()->pluck('id');

            $variants = ProductVariant::query()
                ->whereKey(array_keys($deltas))
                ->orderBy('id')
                ->lockForUpdate()
                ->get(['id', 'sku', 'stock'])
                ->keyBy('id');

            if ($variants->count() !== count($deltas)) {
                throw new InvalidArgumentException('Unknown variant in stock change.');
            }

            foreach ($variants as $variant) {
                $after = $variant->stock + $deltas[$variant->id];

                if ($after < 0) {
                    throw new InsufficientStock($variant->id, $variant->stock, -$deltas[$variant->id]);
                }
            }

            $movements = [];

            foreach ($variants as $variant) {
                $after = $variant->stock + $deltas[$variant->id];

                ProductVariant::query()->whereKey($variant->id)->update(['stock' => $after, 'updated_at' => now()]);

                $movement = new StockMovement;
                $movement->forceFill([
                    'variant_id' => $variant->id,
                    'sku' => $variant->sku,
                    'delta' => $deltas[$variant->id],
                    'stock_after' => $after,
                    'reason' => $reason,
                    'order_id' => $order?->id,
                    'admin_id' => $admin?->id,
                    'note' => $note,
                ])->save();

                $movements[] = $movement;
            }

            return $movements;
        }, attempts: 3);
    }

    /**
     * @throws InsufficientStock
     */
    public function adjust(ProductVariant $variant, int $delta, StockMovementReason $reason, ?Order $order = null, ?Admin $admin = null, ?string $note = null): ?StockMovement
    {
        return $this->apply([$variant->id => $delta], $reason, $order, $admin, $note)[0] ?? null;
    }

    /**
     * Set an absolute count (stock take / admin form): records the difference.
     */
    public function setTo(ProductVariant $variant, int $stock, StockMovementReason $reason, ?Admin $admin = null, ?string $note = null): ?StockMovement
    {
        if ($stock < 0) {
            throw new InvalidArgumentException('Stock cannot be negative.');
        }

        // Same lock order as apply(): parent product first, then the variant.
        return DB::transaction(function () use ($variant, $stock, $reason, $admin, $note): ?StockMovement {
            Product::query()->whereKey($variant->product_id)->lockForUpdate()->pluck('id');
            $current = (int) ProductVariant::query()->whereKey($variant->id)->lockForUpdate()->value('stock');

            return $this->adjust($variant, $stock - $current, $reason, admin: $admin, note: $note);
        }, attempts: 3);
    }
}
