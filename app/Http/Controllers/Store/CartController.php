<?php

namespace App\Http\Controllers\Store;

use App\Actions\Cart\UpdateCartLine;
use App\Domain\Cart\Exceptions\CartLineRejected;
use App\Domain\Checkout\CheckoutPages;
use App\Domain\Storefront\CurrentCart;
use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The cart page and the drawer's line actions (P07). Only the visitor's own cart is read or
 * written; the request carries a size id and a quantity, never a price.
 */
class CartController extends Controller
{
    public function show(Request $request, CheckoutPages $pages): Response
    {
        return Inertia::render('store/cart', [
            'cart' => $pages->cart(CurrentCart::find($request), app()->getLocale()),
            'status' => $request->session()->get('status'),
        ]);
    }

    public function update(Request $request, UpdateCartLine $lines, int $variant): RedirectResponse
    {
        $qty = (int) $request->validate(['qty' => ['required', 'integer', 'min:1', 'max:99']])['qty'];
        $cart = CurrentCart::find($request) ?? abort(404);

        try {
            $lines->setQty($cart, $variant, $qty);
        } catch (CartLineRejected $rejected) {
            return back()->withErrors(['cart' => self::message($rejected)]);
        }

        return back();
    }

    public function destroy(Request $request, UpdateCartLine $lines, int $variant): RedirectResponse
    {
        $lines->remove(CurrentCart::find($request) ?? abort(404), $variant);

        return back();
    }

    public function acknowledge(Request $request, UpdateCartLine $lines): RedirectResponse
    {
        if (($cart = CurrentCart::find($request)) !== null) {
            $lines->acknowledgePrices($cart);
        }

        return back();
    }

    public static function message(CartLineRejected $rejected): string
    {
        $key = $rejected->reason === CartLineRejected::OVER_LIMIT && $rejected->max === 0 ? 'over_limit_none' : $rejected->reason;

        return (string) __('store.cart.rejected.'.$key, ['max' => $rejected->max]);
    }
}
