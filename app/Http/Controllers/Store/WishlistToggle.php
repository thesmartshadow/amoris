<?php

namespace App\Http\Controllers\Store;

use App\Actions\Wishlist\ToggleWishlist;
use App\Domain\Storefront\ProductPage;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/** POST: the signed-in customer's heart on a product (route requires `auth`). */
class WishlistToggle extends Controller
{
    public function __invoke(Request $request, ProductPage $page, ToggleWishlist $toggle, string $product): RedirectResponse
    {
        $user = $request->user('web');
        abort_unless($user instanceof User, 403);
        $model = $page->find($product) ?? abort(404);

        $toggle($user, $model);

        return back();
    }
}
