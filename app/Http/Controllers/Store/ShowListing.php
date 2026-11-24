<?php

namespace App\Http\Controllers\Store;

use App\Domain\Storefront\ListingFilters;
use App\Domain\Storefront\ListingPage;
use App\Domain\Storefront\ListingScope;
use App\Enums\ListingSort;
use App\Http\Controllers\Controller;
use App\Models\Brand;
use App\Models\Category;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The paper listings: all perfumes, a brand, a category, offers. (A gender's collection keeps its
 * night stage: ShowCollection; search: ShowSearch.) Inactive brands/categories that were public
 * once answer 410 Gone (P09); unknown and never-public slugs 404.
 */
class ShowListing extends Controller
{
    public function all(Request $request, ListingPage $page): Response
    {
        return $this->render($request, $page, ListingScope::all(), [
            'kind' => 'all',
            'title' => (string) __('store.listing.all'),
            'countIn' => 'all',
        ]);
    }

    public function offers(Request $request, ListingPage $page): Response
    {
        return $this->render($request, $page, ListingScope::offers(), [
            'kind' => 'offers',
            'title' => (string) __('store.listing.offers'),
            'countIn' => 'offers',
        ]);
    }

    public function brand(Request $request, ListingPage $page, string $brand): Response
    {
        // 410 only for a brand that was public once (it had a published product); a draft brand
        // answers 404 like an unknown one, so drafts cannot be probed before launch (re-audit R9)
        $model = Brand::query()->where('slug', $brand)->where('is_active', true)->first()
            ?? abort(Brand::query()->where('slug', $brand)->whereHas('products', fn ($products) => $products->whereNotNull('published_at'))->exists() ? 410 : 404);

        $name = (string) $model->getTranslation('name', app()->getLocale());

        return $this->render($request, $page, ListingScope::brand($model->id), [
            'kind' => 'brand',
            'title' => $name,
            // P09 SEO: the brand's own meta description (brands have no description field)
            'description' => (string) __('store.seo.brand_description', ['name' => $name]),
            'house' => $model->is_house,
            'countIn' => "brand:{$model->slug}",
        ]);
    }

    public function category(Request $request, ListingPage $page, string $category): Response
    {
        $model = Category::query()->where('slug', $category)->where('is_active', true)->first()
            ?? abort(Category::query()->where('slug', $category)->whereHas('products', fn ($products) => $products->whereNotNull('published_at'))->exists() ? 410 : 404);

        $name = (string) $model->getTranslation('name', app()->getLocale());

        return $this->render($request, $page, ListingScope::category($model->id), [
            'kind' => 'category',
            'title' => $name,
            'description' => (string) __('store.seo.category_description', ['name' => $name]),
            'countIn' => "category:{$model->slug}",
        ]);
    }

    /**
     * @param  array{kind: string, title: string, description?: string, house?: bool, countIn: string}  $heading
     */
    private function render(Request $request, ListingPage $page, ListingScope $scope, array $heading): Response
    {
        $filters = ListingFilters::fromRequest($request, ListingSort::Featured);

        return Inertia::render('store/listing', $page->props($request, $scope, $filters, ListingSort::Featured, $heading));
    }
}
