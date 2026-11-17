<?php

namespace App\Http\Controllers\Store;

use App\Domain\Storefront\ListingFilters;
use App\Domain\Storefront\ListingPage;
use App\Domain\Storefront\ListingScope;
use App\Enums\ListingSort;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** The full search results page (`?q=`), ranked by relevance; never indexed. */
class ShowSearch extends Controller
{
    public function __invoke(Request $request, ListingPage $page): Response
    {
        $filters = ListingFilters::fromRequest($request, ListingSort::Relevance, search: true);

        return Inertia::render('store/search', $page->props($request, ListingScope::search($filters->q), $filters, ListingSort::Relevance, [
            'kind' => 'search',
            'title' => $filters->q === '' ? (string) __('store.search.title') : (string) __('store.search.results_for', ['q' => $filters->q]),
            'countIn' => 'search',
        ]));
    }
}
