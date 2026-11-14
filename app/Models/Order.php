<?php

namespace App\Models;

use App\Domain\Orders\RulesSnapshot;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use Carbon\CarbonImmutable;
use Database\Factories\OrderFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A placed order. Everything shown for it comes from its own snapshot columns, never from mutable
 * catalog or account data. Written only by the order Actions (P07); money is computed on the server.
 * `discount_total` is informational (savings against compare-at prices): total = subtotal + delivery fee.
 *
 * @property int $id
 * @property string $number
 * @property int|null $user_id
 * @property string $customer_name
 * @property string $customer_email
 * @property OrderStatus $status
 * @property PaymentStatus $payment_status
 * @property int $subtotal
 * @property int $discount_total
 * @property int|null $delivery_fee
 * @property int $total
 * @property string $currency
 * @property string $idempotency_key
 * @property CarbonImmutable|null $stock_deducted_at
 * @property CarbonImmutable|null $stock_restored_at
 * @property RulesSnapshot $rules_snapshot
 * @property string $shipping_recipient_name
 * @property string $shipping_phone
 * @property int|null $shipping_governorate_id
 * @property array<string, string> $shipping_governorate_name
 * @property string $shipping_area
 * @property string $shipping_address_line
 * @property string|null $shipping_notes
 * @property string|null $customer_note
 * @property string $locale
 * @property CarbonImmutable $placed_at
 * @property CarbonImmutable|null $confirmed_at
 * @property CarbonImmutable|null $preparing_at
 * @property CarbonImmutable|null $completed_at
 * @property CarbonImmutable|null $cancelled_at
 * @property string|null $cancel_reason
 * @property CarbonImmutable|null $paid_at
 */
#[Fillable([
    'number', 'user_id', 'customer_name', 'customer_email', 'status', 'payment_status',
    'subtotal', 'discount_total', 'delivery_fee', 'total', 'idempotency_key', 'rules_snapshot',
    'shipping_recipient_name', 'shipping_phone', 'shipping_governorate_id', 'shipping_governorate_name',
    'shipping_area', 'shipping_address_line', 'shipping_notes', 'customer_note', 'locale', 'placed_at',
])]
class Order extends Model
{
    /** @use HasFactory<OrderFactory> */
    use HasFactory;

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return HasMany<OrderItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    /**
     * @return HasMany<OrderStatusHistory, $this>
     */
    public function statusHistory(): HasMany
    {
        return $this->hasMany(OrderStatusHistory::class)->orderBy('created_at')->orderBy('id');
    }

    /**
     * @return HasMany<StockMovement, $this>
     */
    public function stockMovements(): HasMany
    {
        return $this->hasMany(StockMovement::class);
    }

    public function customerMayCancel(): bool
    {
        return $this->rules_snapshot->customerCancelUntil->allowsCustomerCancel($this->status);
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'status' => OrderStatus::class,
            'payment_status' => PaymentStatus::class,
            'subtotal' => 'integer',
            'discount_total' => 'integer',
            'delivery_fee' => 'integer',
            'total' => 'integer',
            'rules_snapshot' => RulesSnapshot::class,
            'shipping_governorate_name' => 'array',
            'stock_deducted_at' => 'datetime',
            'stock_restored_at' => 'datetime',
            'placed_at' => 'datetime',
            'confirmed_at' => 'datetime',
            'preparing_at' => 'datetime',
            'completed_at' => 'datetime',
            'cancelled_at' => 'datetime',
            'paid_at' => 'datetime',
        ];
    }
}
