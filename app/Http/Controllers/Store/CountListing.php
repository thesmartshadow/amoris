<?php

namespace App\Http\Controllers\Store;

use App\Domain\Storefront\ListingFilters;
use App\Domain\Storefront\ListingScope;
use App\Domain\Storefront\ProductListing;
use App\Enums\Gender;
use App\Enums\ListingSort;
use App\Http\Controllers\Controller;
use App\Models\Brand;
use App\Models\Category;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The filter sheet's live result count ("show 12 perfumes") before the visitor applies: same
 * filters as the page, the scope named by `in` (all, offers, search, gender:men, brand:slug,
 * category:slug). JSON, throttled; an unknown scope counts 0.
 */
class CountListing extends Controller
{
    public function __invoke(Request $request, ProductListing $listing): JsonResponse
    {
        $filters = ListingFilters::fromRequest($request, ListingSort::Featured, search: true);
        $scope = $this->scope((string) $request->query('in', 'all'), $filters->q);

        return response()->json(['count' => $scope === null ? 0 : $listing->count($scope, $filters)]);
    }

    private function scope(string $in, string $q): ?ListingScope
    {
        [$kind, $value] = array_pad(explode(':', $in, 2), 2, '');

        return match ($kind) {
            'all' => ListingScope::all(),
            'offers' => ListingScope::offers(),
            'search' => ListingScope::search($q),
            'gender' => ($gender = Gender::tryFrom($value)) ? ListingScope::gender($gender) : null,
            'brand' => ($id = Brand::query()->where('slug', $value)->where('is_active', true)->value('id')) ? ListingScope::brand((int) $id) : null,
            'category' => ($id = Category::query()->where('slug', $value)->where('is_active', true)->value('id')) ? ListingScope::category((int) $id) : null,
            default => null,
        };
    }
}
