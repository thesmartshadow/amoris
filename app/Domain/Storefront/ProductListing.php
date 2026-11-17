<?php

namespace App\Domain\Storefront;

use App\Domain\Search\ProductSearch;
use App\Enums\Gender;
use App\Enums\ListingSort;
use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Settings\CatalogSettings;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Pagination\LengthAwarePaginator;

/**
 * One query object for every storefront listing (all, gender, brand, category, offers, search),
 * its live result count, its facets and similar products. Visibility comes from
 * StorefrontCatalog::visible(); prices are `products.price_from` (the lowest active size, kept by
 * the variants trigger) for the filter, the sort and the card alike.
 *
 * Order: sold-out last first when `catalog.out_of_stock_last` is on (for every sort), then the
 * chosen sort, then `id` so pages never repeat or skip a product.
 *
 * @phpstan-type Facets array{genders: list<string>, brands: list<array{slug: string, name: string, house: bool, count: int}>, categories: list<array{slug: string, name: string}>, sizes: list<int>, price: array{min: int, max: int}|null}
 */
final class ProductListing
{
    public const int PAGE_SIZE = 24;

    public function __construct(
        private StorefrontCatalog $catalog,
        private CatalogSettings $settings,
    ) {}

    /**
     * @return Builder<Product>
     */
    public function scoped(ListingScope $scope): Builder
    {
        $query = $this->catalog->visible();

        match ($scope->kind) {
            'gender' => $query->where('products.gender', $scope->gender),
            'brand' => $query->where('products.brand_id', $scope->brandId),
            'category' => $query->whereExists(fn (QueryBuilder $pivot) => $pivot->selectRaw('1')->from('category_product')
                ->whereColumn('category_product.product_id', 'products.id')
                ->where('category_product.category_id', $scope->categoryId)),
            'offers' => $query->whereExists(fn (QueryBuilder $variants) => $variants->selectRaw('1')->from('product_variants')
                ->whereColumn('product_variants.product_id', 'products.id')
                ->where('product_variants.is_active', true)
                ->whereColumn('product_variants.compare_at_price', '>', 'product_variants.price')),
            'search' => ProductSearch::constrain($query, ProductSearch::term($scope->q)),
            default => null,
        };

        return $query;
    }

    /**
     * @return Builder<Product>
     */
    public function filtered(ListingScope $scope, ListingFilters $filters): Builder
    {
        $query = $this->scoped($scope);

        if ($filters->gender !== null && $scope->kind !== 'gender') {
            $query->where('products.gender', $filters->gender);
        }

        if ($filters->category !== null && $scope->kind !== 'category') {
            $query->whereExists(fn (QueryBuilder $pivot) => $pivot->selectRaw('1')->from('category_product')
                ->join('categories', 'categories.id', '=', 'category_product.category_id')
                ->whereColumn('category_product.product_id', 'products.id')
                ->where('categories.slug', $filters->category)
                ->where('categories.is_active', true));
        }

        if ($filters->brands !== [] && $scope->kind !== 'brand') {
            $query->whereIn('products.brand_id', Brand::query()->select('id')->whereIn('slug', $filters->brands));
        }

        if ($filters->min !== null) {
            $query->where('products.price_from', '>=', $filters->min);
        }

        if ($filters->max !== null) {
            $query->where('products.price_from', '<=', $filters->max);
        }

        if ($filters->sizes !== []) {
            $query->whereExists(fn (QueryBuilder $variants) => $variants->selectRaw('1')->from('product_variants')
                ->whereColumn('product_variants.product_id', 'products.id')
                ->where('product_variants.is_active', true)
                ->whereIn('product_variants.size_ml', $filters->sizes)
                // with "in stock" the chosen size itself must be available
                ->when($filters->inStock, fn (QueryBuilder $q) => $q->where('product_variants.stock', '>', 0)));
        }

        if ($filters->inStock) {
            $query->where('products.in_stock', true);
        }

        return $query;
    }

    /**
     * @param  Builder<Product>  $query
     * @return Builder<Product>
     */
    public function ordered(Builder $query, ListingScope $scope, ListingSort $sort): Builder
    {
        if ($this->settings->out_of_stock_last) {
            $query->orderByDesc('products.in_stock');
        }

        $term = $scope->kind === 'search' ? ProductSearch::term($scope->q) : '';
        if ($sort === ListingSort::Relevance && $term === '') {
            $sort = ListingSort::Featured;
        }

        match ($sort) {
            // the AMORIS house line first, then the owner's featured picks
            ListingSort::Featured => $query
                ->orderByRaw('(select brands.is_house from brands where brands.id = products.brand_id) desc')
                ->orderByDesc('products.is_featured')
                ->orderByDesc('products.published_at'),
            ListingSort::Newest => $query->orderByDesc('products.published_at'),
            ListingSort::PriceAsc => $query->orderBy('products.price_from'),
            ListingSort::PriceDesc => $query->orderByDesc('products.price_from'),
            ListingSort::Bestsellers => $query->orderByDesc('products.is_bestseller')->orderByDesc('products.published_at'),
            ListingSort::Relevance => ProductSearch::orderByRelevance($query, $term),
        };

        return $query->orderByDesc('products.id');
    }

    /**
     * @return LengthAwarePaginator<int, Product>
     */
    public function page(ListingScope $scope, ListingFilters $filters, string $path): LengthAwarePaginator
    {
        /** @var LengthAwarePaginator<int, Product> $page */
        $page = $this->ordered($this->filtered($scope, $filters), $scope, $filters->sort)
            ->paginate(self::PAGE_SIZE, ['products.*'], 'page', $filters->page);

        return $page->withPath($path);
    }

    public function count(ListingScope $scope, ListingFilters $filters): int
    {
        return $this->filtered($scope, $filters)->setEagerLoads([])->count();
    }

    /**
     * What the filter sheet offers inside the scope (before the visitor's own filters).
     *
     * @return Facets
     */
    public function facets(ListingScope $scope, string $locale): array
    {
        $ids = fn (): Builder => $this->scoped($scope)->setEagerLoads([])->select('products.id');

        $counts = $this->scoped($scope)->setEagerLoads([])->toBase()
            ->selectRaw('products.brand_id, count(*) as n')
            ->groupBy('products.brand_id')
            ->pluck('n', 'brand_id');

        $brands = array_values(Brand::query()->whereIn('id', $counts->keys())->orderByDesc('is_house')->orderBy('sort')->orderBy('id')->get()
            ->map(fn (Brand $brand): array => [
                'slug' => $brand->slug,
                // Latin brand names print like the packaging in both languages
                'name' => (string) $brand->getTranslation('name', $locale),
                'house' => $brand->is_house,
                'count' => (int) $counts[$brand->id],
            ])->all());

        $categories = array_values(Category::query()->where('is_active', true)
            ->whereExists(fn (QueryBuilder $pivot) => $pivot->selectRaw('1')->from('category_product')
                ->whereColumn('category_product.category_id', 'categories.id')
                ->whereIn('category_product.product_id', $ids()))
            ->orderBy('sort')->orderBy('id')->get()
            ->map(fn (Category $category): array => ['slug' => $category->slug, 'name' => (string) $category->getTranslation('name', $locale)])
            ->all());

        /** @var list<int> $sizes */
        $sizes = ProductVariant::query()->where('is_active', true)->whereIn('product_id', $ids())
            ->distinct()->orderBy('size_ml')->pluck('size_ml')->map(fn (mixed $ml): int => (int) $ml)->values()->all();

        $bounds = $this->scoped($scope)->setEagerLoads([])->toBase()
            ->selectRaw('min(products.price_from) as lo, max(products.price_from) as hi')->first();

        /** @var list<string> $genders */
        $genders = array_values(array_filter(
            array_map(fn (Gender $g): string => $g->value, Gender::cases()),
            fn (string $g): bool => $this->scoped($scope)->setEagerLoads([])->where('products.gender', $g)->exists(),
        ));

        return [
            'genders' => $scope->kind === 'gender' ? [] : $genders,
            'brands' => $brands,
            'categories' => $categories,
            'sizes' => $sizes,
            'price' => $bounds?->lo === null ? null : ['min' => (int) $bounds->lo, 'max' => (int) $bounds->hi],
        ];
    }

    /**
     * Same gender, then the same fragrance family or brand; in stock first; never the product itself.
     *
     * @return list<Product>
     */
    public function similar(Product $product): array
    {
        $limit = $this->settings->similar_products_count;
        if ($limit < 1) {
            return [];
        }

        // either language: a family entered only in Arabic still matches
        $families = array_values(array_filter(array_map('strval', $product->getTranslations('fragrance_family'))));

        return array_values($this->catalog->visible()
            ->where('products.gender', $product->gender)
            ->whereKeyNot($product->id)
            // IS TRUE: a product without a family compares as NULL, and NULLs sort first in DESC
            ->orderByRaw(
                "(products.brand_id = ? OR products.fragrance_family->>'en' = ANY(?::text[]) OR products.fragrance_family->>'ar' = ANY(?::text[])) IS TRUE desc",
                [$product->brand_id, $this->pgArray($families), $this->pgArray($families)],
            )
            ->orderByDesc('products.in_stock')
            ->orderByDesc('products.published_at')
            ->orderByDesc('products.id')
            ->limit($limit)
            ->get()
            ->all());
    }

    /**
     * A PostgreSQL text[] literal, bound as one parameter.
     *
     * @param  list<string>  $values
     */
    private function pgArray(array $values): string
    {
        return '{'.implode(',', array_map(fn (string $v): string => '"'.addcslashes($v, '"\\').'"', $values)).'}';
    }
}
