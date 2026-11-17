<?php

use App\Models\Brand;
use Inertia\Testing\AssertableInertia as Assert;

/**
 * @return list<int>
 */
function searchIds(string $q): array
{
    $ids = [];
    test()->get('/ar/search?q='.rawurlencode($q))->assertOk()->assertInertia(function (Assert $page) use (&$ids) {
        $ids = array_column($page->toArray()['props']['products']['data'], 'id');
    });

    return $ids;
}

test('Arabic spelling variants find the same perfume: hamza alef, taa marbuta, alef maqsura, tashkeel', function () {
    $princess = perfume(['name' => ['ar' => 'الأميرة ليلى', 'en' => 'Princess Night']]);
    perfume(['name' => ['ar' => 'غابة الصنوبر', 'en' => 'Pine Forest']]);

    foreach (['الاميره', 'الأميرة', 'الإميرة', 'الآميرة', 'ليلي', 'ليلى', 'الأَمِيرَةُ', 'الامــيرة'] as $variant) {
        expect(searchIds($variant))->toBe([$princess->id], "query «{$variant}»");
    }
});

test('sizes in Arabic-Indic or Latin digits, with the Arabic or Latin unit', function () {
    $hundred = perfume(['name' => ['ar' => 'عود ملكي', 'en' => 'Royal Oud']], [100 => [90_000, 2]]);
    perfume(['name' => ['ar' => 'عود صغير', 'en' => 'Small Oud']], [50 => [40_000, 2]]);

    expect(searchIds('عود ١٠٠ مل'))->toBe([$hundred->id])
        ->and(searchIds('عود 100 مل'))->toBe([$hundred->id])
        ->and(searchIds('oud 100ml'))->toBe([$hundred->id]);
});

test('English is case-insensitive and brand names match', function () {
    $brand = Brand::factory()->create(['name' => ['ar' => 'أتيليه سيدر', 'en' => 'Atelier Cedre']]);
    $product = perfume(['name' => ['ar' => 'تين', 'en' => 'Fig']], brand: $brand);

    expect(searchIds('ATELIER'))->toBe([$product->id])
        ->and(searchIds('اتيليه'))->toBe([$product->id]);
});

test('ranking: exact name > name prefix > a name word prefix > similarity elsewhere', function () {
    $notes = perfume(['name' => ['ar' => 'غروب', 'en' => 'Sunset'], 'notes_base' => ['ar' => ['عود'], 'en' => ['oud']]]);
    $word = perfume(['name' => ['ar' => 'ملك العود', 'en' => 'King Oudh']]);
    $prefix = perfume(['name' => ['ar' => 'عود ملكي', 'en' => 'Oud Royal']]);
    $exact = perfume(['name' => ['ar' => 'عود', 'en' => 'Oud']]);

    expect(searchIds('oud'))->toBe([$exact->id, $prefix->id, $word->id, $notes->id]);
});

test('a typo still finds the perfume (trigram word similarity)', function () {
    $product = perfume(['name' => ['ar' => 'فانيليا', 'en' => 'Vanilla Smoke']]);

    expect(searchIds('vanila'))->toBe([$product->id]);
});

test('LIKE wildcards in the query are literal; an empty query finds nothing', function () {
    perfume(['name' => ['ar' => 'مسك', 'en' => 'Musk']]);

    expect(searchIds('%'))->toBe([])
        ->and(searchIds('_'))->toBe([])
        ->and(searchIds('   '))->toBe([]);
});

test('the results page is never indexed and sorts by relevance by default', function () {
    perfume(['name' => ['ar' => 'مسك', 'en' => 'Musk']]);

    $this->get('/en/search?q=musk')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('store/search')
        ->where('filters.sort', 'relevance')
        ->where('seo.robots', 'noindex, follow')
        ->where('listing.title', 'Results for “musk”'));
});

test('suggestions: products by relevance and brands, both languages', function () {
    $brand = Brand::factory()->house()->create(['name' => ['ar' => 'أموريس', 'en' => 'AMORIS'], 'slug' => 'amoris']);
    $product = perfume(['name' => ['ar' => 'أموريس للرجال', 'en' => 'AMORIS Homme']], brand: $brand);

    $this->getJson('/ar/search/suggest?q='.rawurlencode('اموريس'))
        ->assertOk()
        ->assertJsonPath('products.0.id', $product->id)
        ->assertJsonPath('products.0.house', true)
        ->assertJsonPath('brands.0.href', url('/ar/brands/amoris'))
        ->assertJsonMissingPath('products.0.sizes');

    $this->getJson('/ar/search/suggest?q=')->assertExactJson(['products' => [], 'brands' => []]);
});
