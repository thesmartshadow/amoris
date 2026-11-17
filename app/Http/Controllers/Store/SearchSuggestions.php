<?php

namespace App\Http\Controllers\Store;

use App\Domain\Search\ArabicNormalizer;
use App\Domain\Search\ProductSearch;
use App\Domain\Storefront\ListingScope;
use App\Domain\Storefront\ProductListing;
use App\Domain\Storefront\StorefrontCatalog;
use App\Enums\ListingSort;
use App\Http\Controllers\Controller;
use App\Models\Brand;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The search overlay's suggestions while typing (debounced client-side, throttled here): up to six
 * products by relevance and up to four brands whose name contains the query, in either language.
 */
class SearchSuggestions extends Controller
{
    public const int PRODUCTS = 6;

    public const int BRANDS = 4;

    public function __invoke(Request $request, ProductListing $listing, StorefrontCatalog $catalog): JsonResponse
    {
        $q = mb_substr(trim((string) $request->query('q', '')), 0, 100);
        $term = ProductSearch::term($q);
        $locale = app()->getLocale();

        if ($term === '') {
            return response()->json(['products' => [], 'brands' => []]);
        }

        $scope = ListingScope::search($q);
        $products = $listing->ordered($listing->scoped($scope), $scope, ListingSort::Relevance)->limit(self::PRODUCTS)->get();

        $brands = Brand::query()->where('is_active', true)->orderByDesc('is_house')->orderBy('sort')->get()
            ->filter(fn (Brand $brand): bool => collect($brand->getTranslations('name'))
                ->contains(fn (mixed $name): bool => is_string($name) && str_contains(ArabicNormalizer::normalize($name), $term)))
            ->take(self::BRANDS)
            ->map(fn (Brand $brand): array => [
                'name' => (string) $brand->getTranslation('name', $locale),
                'house' => $brand->is_house,
                'href' => route('store.brand', ['locale' => $locale, 'brand' => $brand->slug]),
            ])->values();

        return response()->json([
            'products' => $products->map(fn (Product $product): array => [
                ...array_intersect_key($catalog->card($product, $locale), array_flip(['id', 'name', 'brand', 'house', 'gender', 'href', 'image', 'inStock'])),
                // the lowest active size: the price the card and the listing sort show
                'price' => $product->price_from,
            ])->values(),
            'brands' => $brands,
        ]);
    }
}
