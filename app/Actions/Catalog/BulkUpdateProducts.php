<?php

namespace App\Actions\Catalog;

use App\Models\Admin;
use App\Models\Brand;
use App\Models\Product;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * Table bulk actions. Every product is saved through Eloquent (never a query-builder update), so the
 * ProductObserver keeps search_text and published_at right for each row.
 */
final class BulkUpdateProducts
{
    /**
     * @param  iterable<Product>  $products
     */
    public function setActive(Admin $actor, iterable $products, bool $active): int
    {
        return $this->each($actor, $products, fn (Product $product) => $product->is_active = $active);
    }

    /**
     * @param  iterable<Product>  $products
     */
    public function changeBrand(Admin $actor, iterable $products, Brand $brand): int
    {
        return $this->each($actor, $products, fn (Product $product) => $product->brand_id = $brand->id);
    }

    /**
     * @param  iterable<Product>  $products
     * @param  callable(Product): mixed  $change
     */
    private function each(Admin $actor, iterable $products, callable $change): int
    {
        return DB::transaction(function () use ($actor, $products, $change): int {
            $count = 0;

            foreach ($products as $product) {
                Gate::forUser($actor)->authorize('update', $product);
                $change($product);
                $product->save();
                $count++;
            }

            return $count;
        });
    }
}
