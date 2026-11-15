<?php

namespace App\Domain\Storefront;

use App\Models\Cart;
use App\Models\CartItem;
use Illuminate\Http\Request;

/**
 * The visitor's database cart (DOMAIN §1): the signed-in user's cart, otherwise the guest cart whose
 * token is kept in the session. The header shows the number of bottles in it. P07 creates carts and
 * merges the guest cart at sign-in; P04 only reads.
 */
final class CurrentCart
{
    public const string SESSION_KEY = 'cart_token';

    public static function count(Request $request): int
    {
        $user = $request->user();
        $token = $request->hasSession() ? $request->session()->get(self::SESSION_KEY) : null;

        if ($user === null && ! is_string($token)) {
            return 0;
        }

        $cart = Cart::query()
            ->when($user !== null, fn ($query) => $query->where('user_id', $user?->getAuthIdentifier()))
            ->when($user === null, fn ($query) => $query->whereNull('user_id')->where('session_token', $token))
            ->value('id');

        return $cart === null ? 0 : (int) CartItem::query()->where('cart_id', $cart)->sum('qty');
    }
}
