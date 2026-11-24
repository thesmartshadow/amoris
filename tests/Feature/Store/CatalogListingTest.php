<?php

use App\Enums\Gender;
use App\Models\Brand;
use App\Models\Category;
use App\Settings\CatalogSettings;
use Inertia\Testing\AssertableInertia as Assert;

/**
 * @return list<int>
 */
function listedIds(string $url): array
{
    $ids = [];
    test()->get($url)->assertOk()->assertInertia(function (Assert $page) use (&$ids) {
        $ids = array_column($page->toArray()['props']['products']['data'], 'id');
    });

    return $ids;
}

function catalogSettings(bool $showOutOfStock = true, bool $outOfStockLast = true): void
{
    $settings = app(CatalogSettings::class);
    $settings->show_out_of_stock = $showOutOfStock;
    $settings->out_of_stock_last = $outOfStockLast;
    $settings->save();
}

test('each filter narrows the listing: category, brands, price range, size, in stock', function () {
    $a = Brand::factory()->create(['slug' => 'atelier']);
    $b = Brand::factory()->create(['slug' => 'maison']);
    $category = Category::factory()->create(['slug' => 'oud']);
    $cheap = perfume(['gender' => Gender::Men], [50 => [40_000, 3]], $a);
    $mid = perfume(['gender' => Gender::Women], [100 => [90_000, 2], 50 => [70_000, 0]], $b);
    $dear = perfume(['gender' => Gender::Unisex], [100 => [150_000, 0]], $b);
    $category->products()->attach($mid);

    expect(listedIds('/en/products?category=oud'))->toBe([$mid->id])
        ->and(listedIds('/en/products?brand=maison&sort=price_asc'))->toBe([$mid->id, $dear->id])
        ->and(listedIds('/en/products?brand=atelier,maison&sort=price_asc'))->toBe([$cheap->id, $mid->id, $dear->id])
        // price = the lowest active size (price_from), the value the card shows
        ->and(listedIds('/en/products?min=60000&max=100000'))->toBe([$mid->id])
        ->and(listedIds('/en/products?min=100000&max=60000'))->toBe([$mid->id])
        ->and(listedIds('/en/products?size=100&sort=price_asc'))->toBe([$mid->id, $dear->id])
        ->and(listedIds('/en/products?stock=1&sort=price_asc'))->toBe([$cheap->id, $mid->id])
        // with "in stock" the chosen size itself must be available (the 50 ml of $mid is sold out)
        ->and(listedIds('/en/products?size=50&stock=1'))->toBe([$cheap->id]);
});

test('bad filter values are dropped, never an error', function () {
    perfume();

    $this->get('/en/products?sort=drop%20table&min=abc&brand=%3Cscript%3E&size=-5,x&page=-3&stock=yes')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('filters.sort', 'featured')
            ->where('filters.min', null)
            ->where('filters.brands', [])
            ->where('filters.sizes', [])
            ->where('filters.inStock', false)
            ->has('products.data', 1));
});

test('each sort orders the listing, sold-out last first, id last', function () {
    catalogSettings(outOfStockLast: true);
    $house = Brand::factory()->house()->create();
    $old = perfume(['published_at' => now()->subDays(3), 'is_bestseller' => true], [50 => [80_000, 1]]);
    $new = perfume(['published_at' => now()->subDay(), 'is_featured' => true], [50 => [30_000, 1]]);
    $amoris = perfume(['published_at' => now()->subDays(9)], [50 => [60_000, 1]], $house);
    $soldOut = perfume(['published_at' => now()], [50 => [10_000, 0]]);

    expect(listedIds('/en/products'))->toBe([$amoris->id, $new->id, $old->id, $soldOut->id])
        ->and(listedIds('/en/products?sort=newest'))->toBe([$new->id, $old->id, $amoris->id, $soldOut->id])
        ->and(listedIds('/en/products?sort=price_asc'))->toBe([$new->id, $amoris->id, $old->id, $soldOut->id])
        ->and(listedIds('/en/products?sort=price_desc'))->toBe([$old->id, $amoris->id, $new->id, $soldOut->id])
        ->and(listedIds('/en/products?sort=bestsellers'))->toBe([$old->id, $new->id, $amoris->id, $soldOut->id]);

    catalogSettings(outOfStockLast: false);
    expect(listedIds('/en/products?sort=price_asc'))->toBe([$soldOut->id, $new->id, $amoris->id, $old->id]);
});

test('hidden sold-out products leave listings, the count and the facets', function () {
    $inStock = perfume([], [50 => [50_000, 2]]);
    perfume([], [75 => [50_000, 0]]);
    catalogSettings(showOutOfStock: false);

    expect(listedIds('/en/products'))->toBe([$inStock->id]);
    $this->getJson('/en/listing/count?in=all')->assertExactJson(['count' => 1]);
    $this->get('/en/products')->assertInertia(fn (Assert $page) => $page->where('facets.sizes', [50]));
});

test('drafts, unpublished sizes and inactive brands never list', function () {
    $visible = perfume();
    perfume(['is_active' => false]);
    perfume([], [50 => [50_000, 3]], Brand::factory()->inactive()->create());
    $noSize = perfume();
    $noSize->variants()->update(['is_active' => false]);

    expect(listedIds('/en/products'))->toBe([$visible->id]);
});

test('scopes: a gender collection, a brand, a category, offers; never-public or unknown ones 404', function () {
    $brand = Brand::factory()->create(['slug' => 'atelier']);
    $men = perfume(['gender' => Gender::Men], [50 => [50_000, 2]], $brand);
    $women = perfume(['gender' => Gender::Women]);
    $women->variants()->first()?->forceFill(['compare_at_price' => 90_000])->save();
    Category::factory()->create(['slug' => 'oud'])->products()->attach($men);

    $this->get('/ar/collections/men')->assertInertia(fn (Assert $page) => $page
        ->component('store/collection')->where('gender', 'men')->where('listing.title', 'العطور الرجالية')
        ->has('products.data', 1)->where('products.data.0.id', $men->id));
    expect(listedIds('/en/brands/atelier'))->toBe([$men->id])
        ->and(listedIds('/en/categories/oud'))->toBe([$men->id])
        ->and(listedIds('/en/offers'))->toBe([$women->id]);

    Brand::factory()->inactive()->create(['slug' => 'gone']);
    // never public (no published product): 404 like an unknown slug (P09 re-audit R9; SeoTest has the 410)
    $this->get('/en/brands/gone')->assertNotFound();
    $this->get('/en/categories/nope')->assertNotFound();
    $this->get('/en/collections/kids')->assertNotFound();
});

test('24 per page with real page links; canonical without filters; filtered views are noindex', function () {
    foreach (range(1, 25) as $i) {
        perfume(['published_at' => now()->subMinutes($i)]);
    }

    $this->get('/en/products')->assertInertia(fn (Assert $page) => $page
        ->has('products.data', 24)
        ->where('total', 25)
        ->where('seo.canonical', url('/en/products'))
        ->where('seo.robots', null)
        ->where('seo.next', url('/en/products?page=2')));

    $this->get('/en/products?page=2')->assertInertia(fn (Assert $page) => $page
        ->has('products.data', 1)
        ->where('seo.canonical', url('/en/products?page=2'))
        // page 2's previous page is the canonical path, not a ?page=1 duplicate
        ->where('seo.prev', url('/en/products')));

    $this->get('/en/products?sort=price_asc&page=2')->assertInertia(fn (Assert $page) => $page
        ->where('seo.robots', 'noindex, follow')
        ->where('seo.prev', url('/en/products?sort=price_asc')));

    // page links carry only the sanitized state, never the raw query
    $this->get('/en/products?sort=xyz&brand=%3Cb%3E&min=12&junk=1')->assertInertia(fn (Assert $page) => $page
        ->where('seo.next', url('/en/products?min=12&page=2')));
});

test('a gender filter on the paper listings; Extended Arabic-Indic digits in a shared link count', function () {
    $men = perfume(['gender' => Gender::Men], [50 => [40_000, 2]]);
    $women = perfume(['gender' => Gender::Women], [50 => [90_000, 2]]);

    expect(listedIds('/en/products?gender=women'))->toBe([$women->id])
        ->and(listedIds('/en/products?gender=kids&sort=price_asc'))->toBe([$men->id, $women->id])
        ->and(listedIds('/en/products?max=%DB%B5%DB%B0%DB%B0%DB%B0%DB%B0'))->toBe([$men->id]);
    $this->get('/en/products')->assertInertia(fn (Assert $page) => $page->where('facets.genders', ['men', 'women']));
    $this->get('/en/collections/men')->assertInertia(fn (Assert $page) => $page->where('facets.genders', []));
});

test('the live count follows the same filters as the page', function () {
    $brand = Brand::factory()->create(['slug' => 'atelier']);
    perfume(['gender' => Gender::Men], [50 => [40_000, 2]], $brand);
    perfume(['gender' => Gender::Men], [100 => [90_000, 0]], $brand);
    perfume(['gender' => Gender::Women]);

    $this->getJson('/en/listing/count?in=gender:men')->assertExactJson(['count' => 2]);
    $this->getJson('/en/listing/count?in=gender:men&stock=1')->assertExactJson(['count' => 1]);
    $this->getJson('/en/listing/count?in=brand:atelier&max=50000')->assertExactJson(['count' => 1]);
    $this->getJson('/en/listing/count?in=brand:unknown')->assertExactJson(['count' => 0]);
    $this->getJson('/en/listing/count?in=all')->assertExactJson(['count' => 3]);
});

test('facets list the scope\'s brands (house first), sizes and price bounds', function () {
    $house = Brand::factory()->house()->create(['slug' => 'amoris']);
    $other = Brand::factory()->create(['slug' => 'atelier']);
    perfume(['gender' => Gender::Men], [50 => [40_000, 2], 100 => [70_000, 1]], $other);
    perfume(['gender' => Gender::Men], [50 => [65_000, 1]], $house);
    perfume(['gender' => Gender::Women], [30 => [20_000, 1]], $other);

    $this->get('/en/collections/men')->assertInertia(fn (Assert $page) => $page
        ->where('facets.brands.0.slug', 'amoris')
        ->where('facets.brands.0.house', true)
        ->where('facets.brands.1.count', 1)
        ->where('facets.sizes', [50, 100])
        ->where('facets.price', ['min' => 40_000, 'max' => 65_000]));
});
