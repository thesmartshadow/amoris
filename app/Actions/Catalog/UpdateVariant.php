<?php

namespace App\Actions\Catalog;

use App\Models\Admin;
use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * Edits a size's catalog fields (never stock). Locks the parent product before the variant, the
 * same order as StockLedger: the product_variants trigger writes the product row, so updating the
 * variant first would invert the lock order and deadlock against a concurrent order/stock change.
 */
final class UpdateVariant
{
    /**
     * @param  array{size_ml?: int, sku?: string, price?: int, compare_at_price?: int|null, is_active?: bool, sort?: int}  $data
     */
    public function __invoke(Admin $actor, ProductVariant $variant, array $data): ProductVariant
    {
        Gate::forUser($actor)->authorize('update', $variant);

        $attributes = array_intersect_key($data, array_flip(['size_ml', 'sku', 'price', 'compare_at_price', 'is_active', 'sort']));

        return DB::transaction(function () use ($variant, $attributes): ProductVariant {
            Product::query()->whereKey($variant->product_id)->lockForUpdate()->pluck('id');
            ProductVariant::query()->whereKey($variant->id)->lockForUpdate()->pluck('id');

            $variant->fill($attributes)->save();

            return $variant;
        }, attempts: 3);
    }
}
