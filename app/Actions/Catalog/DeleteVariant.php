<?php

namespace App\Actions\Catalog;

use App\Models\Admin;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * Deletes a size that was never ordered (ProductVariantPolicy::delete); ordered sizes are deactivated.
 */
final class DeleteVariant
{
    public function __invoke(Admin $actor, ProductVariant $variant): void
    {
        Gate::forUser($actor)->authorize('delete', $variant);

        DB::transaction(function () use ($actor, $variant): void {
            Product::query()->whereKey($variant->product_id)->lockForUpdate()->pluck('id');
            ProductVariant::query()->whereKey($variant->id)->lockForUpdate()->pluck('id');

            if (OrderItem::query()->where('variant_id', $variant->id)->exists()) {
                Gate::forUser($actor)->authorize('delete', $variant); // now denies
            }

            $variant->delete();
        });
    }
}
