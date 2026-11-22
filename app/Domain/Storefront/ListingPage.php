<?php

namespace App\Domain\Storefront;

use App\Enums\ListingSort;
use App\Models\Product;
use Illuminate\Http\Request;
use Inertia\Inertia;

/**
 * Inertia props shared by every listing page: one page of cards (an Inertia scroll prop: "load
 * more" merges the next page, and each page also has a real `?page=n` link for crawlers), the live
 * total, the applied filters, the facets of the scope and the SEO rules:
 * - canonical = the listing without filters or sort (+ `?page=n` from page 2);
 * - any filter, sort or search term → `noindex, follow` (thin duplicates of the canonical).
 */
final class ListingPage
{
    public function __construct(
        private ProductListing $listing,
        private StorefrontCatalog $catalog,
    ) {}

    /**
     * @param  array{kind: string, title: string, description?: string, gender?: string|null, house?: bool, countIn: string}  $heading
     * @return array<string, mixed>
     */
    public function props(Request $request, ListingScope $scope, ListingFilters $filters, ListingSort $default, array $heading): array
    {
        $locale = app()->getLocale();
        $path = $request->url();
        $page = $this->listing->page($scope, $filters, $path);
        // only the sanitized state travels in page links (never the raw query)
        $page->appends($filters->query($default));
        $cards = $page->through(fn (Product $product): array => $this->catalog->card($product, $locale));

        $current = $page->currentPage();
        $last = max(1, $page->lastPage());
        $narrowed = $filters->isFiltered() || $filters->sort !== $default || $scope->kind === 'search';

        return [
            'listing' => [...$heading, 'defaultSort' => $default->value, 'sorts' => array_map(fn (ListingSort $sort): string => $sort->value, ListingSort::forListing($scope->kind === 'search'))],
            'products' => Inertia::scroll($cards),
            'total' => $page->total(),
            'filters' => $filters->toArray(),
            // a closure: skipped by "load more" (a partial reload of `products` only)
            'facets' => fn (): array => $this->listing->facets($scope, $locale),
            'seo' => [
                'canonical' => $current > 1 ? "{$path}?page={$current}" : $path,
                'robots' => $narrowed ? 'noindex, follow' : null,
                // page 2's previous page is the canonical path itself, not a `?page=1` duplicate
                'prev' => $current > 2 ? $page->previousPageUrl() : ($current === 2 ? $this->withoutPage($page->url(1)) : null),
                'next' => $current < $last ? $page->nextPageUrl() : null,
            ],
        ];
    }

    private function withoutPage(string $url): string
    {
        return rtrim((string) preg_replace('/([?&])page=1(&|$)/', '$1', $url), '?&');
    }
}
