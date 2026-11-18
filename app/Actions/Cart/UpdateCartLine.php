<?php

namespace App\Actions\Cart;

use App\Domain\Cart\Exceptions\CartLineRejected;
use App\Domain\Checkout\CartContents;
use App\Models\Cart;
use App\Models\CartItem;
use App\Settings\CommerceSettings;
use Illuminate\Support\Facades\DB;

/**
 * Cart page / drawer (P07): set a line's quantity, remove it, or accept today's prices. Lines are
 * found only inside the visitor's own cart (another cart's line is 404). The cart row is locked,
 * as in AddToCart and PlaceOrder. A quantity is refused above min(stock, max_qty_per_line) and
 * for a size no longer on sale; the line's remembered price becomes today's price.
 */
final class UpdateCartLine
{
    public function __construct(private CommerceSettings $commerce) {}

    public function setQty(Cart $cart, int $variantId, int $qty): CartItem
    {
        return DB::transaction(function () use ($cart, $variantId, $qty): CartItem {
            $item = $this->line($cart, $variantId);
            $state = CartContents::states([$variantId])[$variantId] ?? null;

            if ($state === null || ! $state->onSale) {
                throw new CartLineRejected(CartLineRejected::UNAVAILABLE);
            }
            if ($state->stock < 1) {
                throw new CartLineRejected(CartLineRejected::SOLD_OUT);
            }
            $max = min($state->stock, $this->commerce->max_qty_per_line);
            if ($qty > $max) {
                throw new CartLineRejected(CartLineRejected::OVER_LIMIT, $max);
            }

            $item->forceFill(['qty' => $qty, 'price_seen' => $state->price])->save();

            return $item;
        });
    }

    public function remove(Cart $cart, int $variantId): void
    {
        DB::transaction(fn () => $this->line($cart, $variantId)->delete());
    }

    /** "OK" on the price notes: every line remembers today's price. */
    public function acknowledgePrices(Cart $cart): void
    {
        DB::transaction(function () use ($cart): void {
            $items = CartItem::query()->where('cart_id', $cart->id)->get();
            $states = CartContents::states($items->pluck('variant_id')->all());
            foreach ($items as $item) {
                if (isset($states[$item->variant_id])) {
                    $item->forceFill(['price_seen' => $states[$item->variant_id]->price])->save();
                }
            }
        });
    }

    private function line(Cart $cart, int $variantId): CartItem
    {
        Cart::query()->whereKey($cart->id)->lockForUpdate()->pluck('id');

        return CartItem::query()->where('cart_id', $cart->id)->where('variant_id', $variantId)->first() ?? abort(404);
    }
}
