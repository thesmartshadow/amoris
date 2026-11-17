<?php

namespace App\Http\Controllers\Account;

use App\Domain\Storefront\StorefrontCatalog;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The customer's wishlist (SPEC §6): their hearts, newest first, as storefront cards. Products
 * that are no longer on sale are counted, not shown.
 */
class ShowWishlist extends Controller
{
    use AccountPages;

    public function __invoke(Request $request, StorefrontCatalog $catalog): Response
    {
        $user = $this->customer($request);
        $ids = $user->wishlistItems()->latest('id')->pluck('product_id');
        $products = $catalog->visible(withSoldOut: true)->whereKey($ids)->get()->keyBy('id');
        $ordered = $ids->map(fn (int $id) => $products->get($id))->filter()->values();

        return Inertia::render('store/account/wishlist', [
            'products' => $catalog->cards($ordered, app()->getLocale()),
            'unavailable' => $ids->count() - $ordered->count(),
        ]);
    }
}
