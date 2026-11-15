<?php

namespace App\Actions\Catalog;

use App\Domain\Catalog\StockLedger;
use App\Enums\StockMovementReason;
use App\Models\Admin;
use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use InvalidArgumentException;

/**
 * Creates a size with zero stock and books its opening stock through StockLedger, in one transaction
 * (the variant observer refuses non-zero stock on create).
 */
final class CreateVariant
{
    public function __construct(private StockLedger $ledger) {}

    /**
     * @param  array{size_ml: int, sku: string, price: int, compare_at_price?: int|null, is_active?: bool, sort?: int}  $data
     */
    public function __invoke(Admin $actor, Product $product, array $data, int $openingStock = 0): ProductVariant
    {
        Gate::forUser($actor)->authorize('update', $product);
        Gate::forUser($actor)->authorize('create', ProductVariant::class);

        if ($openingStock < 0 || $openingStock > AdjustStock::MAX_DELTA) {
            throw new InvalidArgumentException('Opening stock must be between 0 and '.AdjustStock::MAX_DELTA.'.');
        }

        return DB::transaction(function () use ($actor, $product, $data, $openingStock): ProductVariant {
            // Product row first, as StockLedger does (the variants trigger writes it).
            Product::query()->whereKey($product->id)->lockForUpdate()->pluck('id');

            $variant = new ProductVariant;
            $variant->fill([
                'size_ml' => $data['size_ml'],
                'sku' => $data['sku'],
                'price' => $data['price'],
                'compare_at_price' => $data['compare_at_price'] ?? null,
                'is_active' => $data['is_active'] ?? true,
                'sort' => $data['sort'] ?? 0,
            ]);
            $variant->product()->associate($product);
            $variant->save();

            if ($openingStock > 0) {
                Gate::forUser($actor)->authorize('updateStock', $variant);
                $this->ledger->adjust($variant, $openingStock, StockMovementReason::AdminAdjust, admin: $actor, note: __('admin.stock.opening_note'));
            }

            return $variant->refresh();
        });
    }
}
