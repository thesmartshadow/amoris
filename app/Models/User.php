<?php

namespace App\Models;

use App\Models\Concerns\NormalizesIraqiPhone;
use App\Notifications\ResetCustomerPassword;
use App\Notifications\VerifyCustomerEmail;
use Database\Factories\UserFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Contracts\Translation\HasLocalePreference;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Prunable;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * @property int $id
 * @property string $name
 * @property string $email
 * @property string|null $phone
 * @property string $locale
 * @property Carbon|null $email_verified_at
 * @property Carbon|null $ever_verified_at
 * @property Carbon|null $first_signed_in_at
 * @property string $password
 * @property string|null $remember_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['name', 'email', 'phone', 'locale', 'password'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable implements HasLocalePreference, MustVerifyEmail
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, NormalizesIraqiPhone, Notifiable, Prunable;

    /** Unused, unverified accounts are deleted after this many days (P07 §12.4, F1). */
    public const int UNVERIFIED_TTL_DAYS = 30;

    /**
     * The first proof of the email (verification link, or a reset through the emailed link) is
     * recorded once and never cleared (P08 step 0): an email change un-verifies the account, a
     * later reset still knows the account was its owner's.
     */
    protected static function booted(): void
    {
        static::saving(function (User $user): void {
            if ($user->email_verified_at !== null && $user->ever_verified_at === null) {
                $user->ever_verified_at = $user->email_verified_at;
            }
        });
    }

    /** The email was proven at least once, today's address or an earlier one. */
    public function wasEverVerified(): bool
    {
        return $this->ever_verified_at !== null || $this->email_verified_at !== null;
    }

    /**
     * Pre-account-takeover cleanup (P07 §12.4, F1): an account nobody confirmed within 30 days
     * and nobody ever used (never signed in, no orders, addresses or wishlist) is removed; its
     * cart cascades. Verification is optional, so a customer who used the account keeps it even
     * unverified. Daily, via model:prune.
     *
     * @return Builder<static>
     */
    public function prunable(): Builder
    {
        return static::query()
            ->whereNull('email_verified_at')
            ->whereNull('first_signed_in_at')
            ->where('created_at', '<', now()->subDays(self::UNVERIFIED_TTL_DAYS))
            ->whereDoesntHave('orders')
            ->whereDoesntHave('addresses')
            ->whereDoesntHave('wishlistItems');
    }

    /**
     * Deletes only if the account is still prunable once its row is locked: the lock waits for an
     * order being placed for this account (its foreign key holds the row), and the re-check, a new
     * statement under READ COMMITTED, then sees that order, so `orders.user_id` is never nulled
     * by a prune. (Placing an order needs a sign-in, which already keeps the account.)
     */
    public function prune(): bool
    {
        return DB::transaction(function (): bool {
            if (static::query()->whereKey($this->getKey())->lockForUpdate()->first() === null
                || ! $this->prunable()->whereKey($this->getKey())->exists()) {
                return false;
            }

            $this->pruning();

            return (bool) $this->delete();
        });
    }

    /** Emails go out in the account's language (set at sign-up, the storefront's language). */
    public function preferredLocale(): string
    {
        return in_array($this->locale, config('app.supported_locales'), true) ? $this->locale : (string) config('app.locale');
    }

    public function sendEmailVerificationNotification(): void
    {
        $this->notify(new VerifyCustomerEmail);
    }

    /**
     * @param  string  $token
     */
    public function sendPasswordResetNotification(#[\SensitiveParameter] $token): void
    {
        $this->notify(new ResetCustomerPassword($token));
    }

    /**
     * Stored lower-case: one account per address however it is typed.
     *
     * @return Attribute<string, string>
     */
    protected function email(): Attribute
    {
        return Attribute::make(set: fn (string $value) => mb_strtolower(trim($value)));
    }

    /**
     * @return HasMany<Order, $this>
     */
    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    /**
     * @return HasMany<Address, $this>
     */
    public function addresses(): HasMany
    {
        return $this->hasMany(Address::class);
    }

    /**
     * @return HasMany<WishlistItem, $this>
     */
    public function wishlistItems(): HasMany
    {
        return $this->hasMany(WishlistItem::class);
    }

    /**
     * @return HasOne<Cart, $this>
     */
    public function cart(): HasOne
    {
        return $this->hasOne(Cart::class);
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'ever_verified_at' => 'datetime',
            'first_signed_in_at' => 'datetime',
            'password' => 'hashed',
        ];
    }
}
