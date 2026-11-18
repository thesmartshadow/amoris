<?php

namespace App\Actions\Cart;

use App\Domain\Storefront\StorefrontCatalog;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\ProductVariant;
use App\Models\User;
use App\Settings\CommerceSettings;
use Illuminate\Support\Facades\DB;

/**
 * At sign-in and registration the guest cart joins the customer's cart (SPEC §7, DOMAIN §4):
 * quantities of the same size add up, then each line is clamped to min(stock,
 * `commerce.max_qty_per_line`); sizes no longer on sale (inactive, hidden product, sold out)
 * are left out. Both carts are locked (id order) and the guest cart is deleted, so a replay
 * merges nothing twice. Returns what changed so the page can say so.
 *
 * @phpstan-type MergeNote array{variant: int, name: string, size: int, reason: 'reduced'|'removed', qty: int}
 */
final class MergeGuestCart
{
    public function __construct(
        private StorefrontCatalog $catalog,
        private CommerceSettings $commerce,
    ) {}

    /**
     * @return list<MergeNote>
     */
    public function __invoke(User $user, string $guestToken): array
    {
        return DB::transaction(function () use ($user, $guestToken): array {
            $guest = Cart::query()->whereNull('user_id')->where('session_token', $guestToken)->first();

            if ($guest === null) {
                return [];
            }

            $own = Cart::query()->where('user_id', $user->id)->first()
                ?? Cart::unguarded(fn (): Cart => Cart::query()->createOrFirst(['user_id' => $user->id]));

            Cart::query()->whereKey([$guest->id, $own->id])->orderBy('id')->lockForUpdate()->pluck('id');

            $guestItems = CartItem::query()->where('cart_id', $guest->id)->get()->keyBy('variant_id');
            $ownItems = CartItem::query()->where('cart_id', $own->id)->get()->keyBy('variant_id');

            $variants = ProductVariant::query()->whereKey($guestItems->keys())->with('product:id,name')->get()->keyBy('id');
            $onSale = ProductVariant::query()
                ->whereKey($guestItems->keys())
                ->where('is_active', true)
                ->whereIn('product_id', $this->catalog->visible(withSoldOut: true)->setEagerLoads([])->select('products.id'))
                ->pluck('id')
                ->flip();

            $notes = [];

            foreach ($guestItems as $variantId => $guestItem) {
                $variant = $variants->get($variantId);
                $existing = $ownItems->get($variantId);
                $wanted = ($existing->qty ?? 0) + $guestItem->qty;
                $max = $variant === null || ! $onSale->has($variantId) ? 0 : min($variant->stock, $this->commerce->max_qty_per_line);
                $kept = max($existing->qty ?? 0, min($wanted, $max));

                if ($kept < $wanted) {
                    $notes[] = [
                        'variant' => (int) $variantId,
                        'name' => $variant !== null ? (string) $variant->product->getTranslation('name', app()->getLocale()) : '',
                        'size' => $variant->size_ml ?? 0,
                        'reason' => $kept === 0 ? 'removed' : 'reduced',
                        'qty' => $kept,
                    ];
                }

                if ($kept === 0 || $kept === ($existing->qty ?? 0)) {
                    continue;
                }

                $item = $existing ?? new CartItem(['variant_id' => (int) $variantId]);
                $item->cart_id = $own->id;
                $item->qty = $kept;
                // a line new to the account keeps the price the guest saw when adding it
                $item->price_seen ??= $guestItem->price_seen;
                $item->save();
            }

            $guest->delete();
            $own->touch();

            return $notes;
        });
    }
}
