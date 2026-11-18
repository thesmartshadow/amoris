<?php

namespace App\Domain\Storefront;

use App\Models\Cart;
use App\Models\CartItem;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * The visitor's database cart (DOMAIN §1): the signed-in user's cart, otherwise the guest cart whose
 * token is kept in the session. The header shows the number of bottles in it. P05 creates carts on
 * the first add (`forWrite`); P07 merges the guest cart at sign-in.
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

    /**
     * The visitor's cart if one exists (no write): the user's, else the session's guest cart.
     */
    public static function find(Request $request): ?Cart
    {
        $user = $request->user('web');
        if ($user !== null) {
            return Cart::query()->where('user_id', $user->id)->first();
        }

        $token = $request->hasSession() ? $request->session()->get(self::SESSION_KEY) : null;

        return is_string($token) && Str::isUuid($token)
            ? Cart::query()->whereNull('user_id')->where('session_token', $token)->first()
            : null;
    }

    /**
     * The cart an add-to-cart writes to, created on first use: the user's single cart (a partial
     * unique index makes concurrent first adds converge on one row), else the guest cart of the
     * session's token (a new uuid is put in the session).
     */
    public static function forWrite(Request $request): Cart
    {
        $user = $request->user('web');

        if ($user !== null) {
            // ownership is never mass-assigned from input: the id comes from the session's user
            return Cart::query()->where('user_id', $user->id)->first()
                ?? Cart::unguarded(fn (): Cart => Cart::query()->createOrFirst(['user_id' => $user->id]));
        }

        $session = $request->session();
        $token = $session->get(self::SESSION_KEY);

        if (is_string($token) && Str::isUuid($token)) {
            $cart = Cart::query()->whereNull('user_id')->where('session_token', $token)->first();

            if ($cart !== null) {
                return $cart;
            }
        }

        $cart = new Cart;
        $cart->session_token = (string) Str::uuid();
        $cart->save();
        $session->put(self::SESSION_KEY, $cart->session_token);

        return $cart;
    }
}
