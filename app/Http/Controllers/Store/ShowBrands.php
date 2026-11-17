<?php

namespace App\Http\Controllers\Store;

use App\Domain\Storefront\ListingScope;
use App\Domain\Storefront\ProductListing;
use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

/** Every brand with something on sale, the AMORIS house line first. */
class ShowBrands extends Controller
{
    public function __invoke(ProductListing $listing): Response
    {
        $locale = app()->getLocale();

        return Inertia::render('store/brands', [
            'brands' => array_map(fn (array $brand): array => [
                ...$brand,
                'href' => route('store.brand', ['locale' => $locale, 'brand' => $brand['slug']]),
            ], $listing->facets(ListingScope::all(), $locale)['brands']),
        ]);
    }
}
