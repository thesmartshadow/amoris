<?php

namespace App\Http\Controllers\Store;

use App\Domain\Storefront\StorefrontCatalog;
use App\Enums\Gender;
use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

/**
 * A gender's collection: the page the hero's pour lands on (P01d). The AMORIS house line first,
 * then the rest in listing order. P05 extends this same route with filters, sort and pagination.
 */
class ShowCollection extends Controller
{
    public const int PAGE_SIZE = 24;

    public function __invoke(string $gender, StorefrontCatalog $catalog): Response
    {
        $locale = app()->getLocale();
        $query = $catalog->visible()->where('products.gender', Gender::from($gender));
        $products = $catalog->ordered(
            // the house line first, then the listing order
            $query->orderByRaw('exists (select 1 from brands where brands.id = products.brand_id and brands.is_house) desc'),
        )->limit(self::PAGE_SIZE)->get();

        return Inertia::render('store/collection', [
            'gender' => $gender,
            'products' => $catalog->cards($products, $locale),
        ]);
    }
}
