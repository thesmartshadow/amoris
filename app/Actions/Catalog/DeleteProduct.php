<?php

namespace App\Actions\Catalog;

use App\Models\Admin;
use App\Models\OrderItem;
use App\Models\Product;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * Hard-deletes a product that was never ordered (ProductPolicy::delete); ordered products are hidden.
 * The order check is repeated under a lock so an order placed meanwhile still blocks the delete.
 */
final class DeleteProduct
{
    public function __invoke(Admin $actor, Product $product): void
    {
        Gate::forUser($actor)->authorize('delete', $product);

        DB::transaction(function () use ($actor, $product): void {
            Product::query()->whereKey($product->id)->lockForUpdate()->pluck('id');

            if (OrderItem::query()->where('product_id', $product->id)->exists()) {
                Gate::forUser($actor)->authorize('delete', $product); // now denies
            }

            $product->delete();
        });
    }
}
