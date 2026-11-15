<?php

namespace App\Models;

use App\Observers\ProductVariantObserver;
use Database\Factories\ProductVariantFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * One size of a product with its own price and stock. `stock` is not fillable and cannot be changed
 * through Eloquent after creation: every change goes through App\Domain\Catalog\StockLedger.
 *
 * @property int $id
 * @property int $product_id
 * @property int $size_ml
 * @property string $sku
 * @property int $price
 * @property int|null $compare_at_price
 * @property int $stock
 * @property bool $is_active
 * @property int $sort
 * @property-read Product $product
 */
#[Fillable(['product_id', 'size_ml', 'sku', 'price', 'compare_at_price', 'is_active', 'sort'])]
#[ObservedBy(ProductVariantObserver::class)]
class ProductVariant extends Model
{
    /** @use HasFactory<ProductVariantFactory> */
    use HasFactory;

    /**
     * @return BelongsTo<Product, $this>
     */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    /**
     * @return HasMany<StockMovement, $this>
     */
    public function stockMovements(): HasMany
    {
        return $this->hasMany(StockMovement::class, 'variant_id');
    }

    public function isDiscounted(): bool
    {
        return $this->compare_at_price !== null && $this->compare_at_price > $this->price;
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'size_ml' => 'integer',
            'price' => 'integer',
            'compare_at_price' => 'integer',
            'stock' => 'integer',
            'is_active' => 'boolean',
            'sort' => 'integer',
        ];
    }
}
