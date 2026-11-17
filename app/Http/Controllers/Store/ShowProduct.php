<?php

namespace App\Http\Controllers\Store;

use App\Domain\Storefront\ProductPage;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\WishlistItem;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** The product page (SPEC §5). Drafts, unpublished products and inactive brands answer 404. */
class ShowProduct extends Controller
{
    public function __invoke(Request $request, ProductPage $page, string $product): Response
    {
        $model = $page->find($product) ?? abort(404);
        $user = $request->user('web');
        $wishlisted = $user instanceof User
            && WishlistItem::query()->where('user_id', $user->id)->where('product_id', $model->id)->exists();

        return Inertia::render('store/product', $page->props($model, app()->getLocale(), $wishlisted));
    }
}
