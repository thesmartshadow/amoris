<?php

namespace App\Http\Controllers\Store;

use App\Domain\Storefront\ListingFilters;
use App\Domain\Storefront\ListingPage;
use App\Domain\Storefront\ListingScope;
use App\Enums\Gender;
use App\Enums\ListingSort;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * A gender's collection: the page the hero's pour lands on (P01d), with the listing's filters, sort
 * and pagination (P05). Default order: the AMORIS house line first, then featured, then newest.
 */
class ShowCollection extends Controller
{
    public function __invoke(Request $request, ListingPage $page, string $gender): Response
    {
        $filters = ListingFilters::fromRequest($request, ListingSort::Featured);

        return Inertia::render('store/collection', [
            'gender' => $gender,
            ...$page->props($request, ListingScope::gender(Gender::from($gender)), $filters, ListingSort::Featured, [
                'kind' => 'gender',
                'title' => (string) __("store.night.{$gender}.collection"),
                'gender' => $gender,
                'countIn' => "gender:{$gender}",
            ]),
        ]);
    }
}
