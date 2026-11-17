<?php

namespace App\Http\Controllers\Store;

use App\Actions\Cart\AddToCart;
use App\Domain\Cart\Exceptions\CartLineRejected;
use App\Domain\Storefront\CurrentCart;
use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;

/**
 * POST add-to-cart from the product page: only the size id and the quantity are read (prices,
 * totals and stock are the server's). A refusal comes back as a plain-language form error.
 */
class AddCartItem extends Controller
{
    public function __invoke(Request $request, AddToCart $add): RedirectResponse
    {
        $data = $request->validate([
            'variant' => ['required', 'integer', 'min:1'],
            'qty' => ['required', 'integer', 'min:1', 'max:99'],
        ]);

        try {
            $item = $add(CurrentCart::forWrite($request), (int) $data['variant'], (int) $data['qty']);
        } catch (CartLineRejected $rejected) {
            return back()->withErrors([
                'cart' => (string) __('store.cart.rejected.'.($rejected->reason === CartLineRejected::OVER_LIMIT && $rejected->max === 0 ? 'over_limit_none' : $rejected->reason), ['max' => $rejected->max]),
            ]);
        }

        Inertia::flash('cartAdded', ['variant' => $item->variant_id, 'qty' => (int) $data['qty']]);

        return back();
    }
}
