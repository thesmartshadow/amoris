<?php

namespace App\Http\Controllers\Store;

use App\Domain\Storefront\ProductPage;
use App\Http\Controllers\Controller;
use App\Models\Product;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** The product page (SPEC §5). Drafts, unpublished products and inactive brands answer 404. */
class ShowProduct extends Controller
{
    public function __invoke(Request $request, ProductPage $page, string $product): Response
    {
        // P09 SEO: a product that was published but is no longer on sale is Gone (search engines
        // drop it sooner); an unknown or never-published slug stays Not Found
        $model = $page->find($product) ?? abort(Product::query()->where('slug', $product)->whereNotNull('published_at')->exists() ? 410 : 404);

        return Inertia::render('store/product', $page->props($model, app()->getLocale()));
    }
}
