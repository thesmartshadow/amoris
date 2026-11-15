<?php

namespace App\Models;

use App\Enums\StockMovementReason;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Append-only stock ledger row, written only by App\Domain\Catalog\StockLedger.
 *
 * @property int $id
 * @property int|null $variant_id
 * @property string $sku
 * @property int $delta
 * @property int $stock_after
 * @property StockMovementReason $reason
 * @property int|null $order_id
 * @property int|null $admin_id
 * @property string|null $note
 * @property CarbonImmutable $created_at
 */
class StockMovement extends Model
{
    public const UPDATED_AT = null;

    /** @var list<string> */
    protected $fillable = [];

    /**
     * @return BelongsTo<ProductVariant, $this>
     */
    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    /**
     * @return BelongsTo<Order, $this>
     */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /**
     * @return BelongsTo<Admin, $this>
     */
    public function admin(): BelongsTo
    {
        return $this->belongsTo(Admin::class);
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'delta' => 'integer',
            'stock_after' => 'integer',
            'reason' => StockMovementReason::class,
            'created_at' => 'datetime',
        ];
    }
}
