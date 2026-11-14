<?php

namespace App\Models;

use App\Enums\Gender;
use Database\Factories\OrderItemFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Snapshot of one ordered line. `variant_id` / `product_id` become null when the catalog row is deleted.
 *
 * @property int $id
 * @property int $order_id
 * @property int|null $variant_id
 * @property int|null $product_id
 * @property array<string, string> $product_name_snapshot
 * @property array<string, string> $brand_name_snapshot
 * @property Gender $gender_snapshot
 * @property int $size_ml
 * @property string $sku
 * @property int $unit_price
 * @property int|null $compare_at_price
 * @property int $qty
 * @property int $line_total
 * @property string|null $image_path_snapshot
 */
#[Fillable([
    'variant_id', 'product_id', 'product_name_snapshot', 'brand_name_snapshot', 'gender_snapshot',
    'size_ml', 'sku', 'unit_price', 'compare_at_price', 'qty', 'line_total', 'image_path_snapshot',
])]
class OrderItem extends Model
{
    /** @use HasFactory<OrderItemFactory> */
    use HasFactory;

    /**
     * @return BelongsTo<Order, $this>
     */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /**
     * @return BelongsTo<ProductVariant, $this>
     */
    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class);
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'product_name_snapshot' => 'array',
            'brand_name_snapshot' => 'array',
            'gender_snapshot' => Gender::class,
            'size_ml' => 'integer',
            'unit_price' => 'integer',
            'compare_at_price' => 'integer',
            'qty' => 'integer',
            'line_total' => 'integer',
        ];
    }
}
