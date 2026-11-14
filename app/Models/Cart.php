<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Database\Factories\CartFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\MassPrunable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A database cart, owned by a user or by a guest session token. Holds no prices.
 *
 * @property int $id
 * @property int|null $user_id
 * @property string|null $session_token
 * @property CarbonImmutable|null $created_at
 * @property CarbonImmutable|null $updated_at
 */
class Cart extends Model
{
    /** @use HasFactory<CartFactory> */
    use HasFactory, MassPrunable;

    /** Guest carts untouched this long are pruned. */
    public const int GUEST_TTL_DAYS = 30;

    /** Empty user carts are pruned after a grace day (so an add-to-cart in flight never races the prune). */
    public const int EMPTY_USER_CART_GRACE_DAYS = 1;

    /** @var list<string> Ownership is assigned by the cart resolver, never mass-assigned. */
    protected $fillable = [];

    /**
     * Daily (`model:prune`, routes/console.php): guest carts untouched for 30 days and empty user
     * carts. Items go with their cart (FK cascade).
     *
     * @return Builder<static>
     */
    public function prunable(): Builder
    {
        return static::query()
            ->where(fn (Builder $query) => $query
                ->whereNull('user_id')
                ->where('updated_at', '<', now()->subDays(self::GUEST_TTL_DAYS)))
            ->orWhere(fn (Builder $query) => $query
                ->whereNotNull('user_id')
                ->whereDoesntHave('items')
                ->where('updated_at', '<', now()->subDays(self::EMPTY_USER_CART_GRACE_DAYS)));
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return HasMany<CartItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(CartItem::class);
    }
}
