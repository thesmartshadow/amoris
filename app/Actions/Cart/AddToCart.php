<?php

namespace App\Actions\Cart;

use App\Domain\Cart\Exceptions\CartLineRejected;
use App\Domain\Storefront\StorefrontCatalog;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\ProductVariant;
use App\Settings\CommerceSettings;
use Illuminate\Support\Facades\DB;

/**
 * Adds a size to the visitor's cart (DOMAIN §3–§4). The request carries only the size and the
 * quantity: prices are never read from the client (the cart holds none; P07 prices from the DB).
 * Refused: a size that is inactive or whose product is not on sale, a sold-out size, and a line
 * that would exceed min(stock, `commerce.max_qty_per_line`). The cart row is locked so two
 * parallel adds cannot both pass the cap. Stock is not reserved (checkout re-validates under lock).
 */
final class AddToCart
{
    public function __construct(
        private StorefrontCatalog $catalog,
        private CommerceSettings $commerce,
    ) {}

    public function __invoke(Cart $cart, int $variantId, int $qty): CartItem
    {
        return DB::transaction(function () use ($cart, $variantId, $qty): CartItem {
            Cart::query()->whereKey($cart->id)->lockForUpdate()->pluck('id');

            $variant = ProductVariant::query()
                ->whereKey($variantId)
                ->where('is_active', true)
                ->whereIn('product_id', $this->catalog->visible(withSoldOut: true)->setEagerLoads([])->select('products.id'))
                ->first();

            if ($variant === null) {
                throw new CartLineRejected(CartLineRejected::UNAVAILABLE);
            }

            if ($variant->stock < 1) {
                throw new CartLineRejected(CartLineRejected::SOLD_OUT);
            }

            $max = min($variant->stock, $this->commerce->max_qty_per_line);
            $item = CartItem::query()->where('cart_id', $cart->id)->where('variant_id', $variant->id)->first();
            $total = ($item->qty ?? 0) + $qty;

            if ($qty < 1 || $total > $max) {
                throw new CartLineRejected(CartLineRejected::OVER_LIMIT, max(0, $max - ($item->qty ?? 0)));
            }

            $item ??= new CartItem(['variant_id' => $variant->id]);
            $item->cart_id = $cart->id;
            $item->qty = $total;
            // the price the customer saw when adding (the cart notes a change before checkout)
            $item->price_seen = $variant->price;
            $item->save();

            return $item;
        });
    }
}
