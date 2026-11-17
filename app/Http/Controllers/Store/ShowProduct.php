<?php

namespace App\Http\Controllers\Store;

use App\Domain\Storefront\ProductPage;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** The product page (SPEC §5). Drafts, unpublished products and inactive brands answer 404. */
class ShowProduct extends Controller
{
    public function __invoke(Request $request, ProductPage $page, string $product): Response
    {
        $model = $page->find($product) ?? abort(404);

        return Inertia::render('store/product', $page->props($model, app()->getLocale()));
    }
}
