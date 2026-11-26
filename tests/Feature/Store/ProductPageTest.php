<?php

use App\Enums\Gender;
use App\Models\Brand;
use App\Models\User;
use App\Models\WishlistItem;
use App\Settings\CatalogSettings;
use App\Settings\CommerceSettings;
use Inertia\Testing\AssertableInertia as Assert;

test('the page carries each size with its own price, availability and add limit — never the stock count', function () {
    $commerce = app(CommerceSettings::class);
    $commerce->max_qty_per_line = 4;
    $commerce->save();
    $product = perfume(['slug' => 'royal-oud', 'gender' => Gender::Men], [50 => [50_000, 2], 100 => [90_000, 37], 200 => [150_000, 0]]);
    $product->variants()->where('size_ml', 100)->update(['compare_at_price' => 110_000]);

    $this->get('/en/products/royal-oud')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('store/product')
        ->where('product.slug', 'royal-oud')
        ->where('product.gender', 'men')
        ->where('product.concentration', 'Eau de Parfum')
        ->where('product.sizes.0', fn ($size) => $size['ml'] === 50 && $size['price'] === 50_000 && $size['maxQty'] === 2 && $size['inStock'] === true)
        ->where('product.sizes.1.compareAt', 110_000)
        ->where('product.sizes.1.maxQty', 4)
        ->where('product.sizes.2.inStock', false)
        ->where('product.sizes.2.maxQty', 0)
        ->missing('product.sizes.0.stock'));
});

test('notes and family only when present; inactive sizes are not offered', function () {
    $plain = perfume(['slug' => 'plain'], [50 => [50_000, 1], 30 => [30_000, 1]]);
    $plain->variants()->where('size_ml', 30)->update(['is_active' => false]);
    perfume(['slug' => 'noted', 'fragrance_family' => ['ar' => 'خشبي', 'en' => 'Woody']])
        ->forceFill(['notes_top' => ['ar' => ['برغموت'], 'en' => ['Bergamot']]])->save();

    $this->get('/en/products/plain')->assertInertia(fn (Assert $page) => $page
        ->has('product.sizes', 1)
        ->where('product.family', null)
        ->where('product.notes.top', []));
    $this->get('/ar/products/noted')->assertInertia(fn (Assert $page) => $page
        ->where('product.family', 'خشبي')
        ->where('product.notes.top', ['برغموت']));
});

test('products taken off sale, of inactive brands or without an active size are Gone (410); never-published and unknown slugs 404', function () {
    perfume(['slug' => 'withdrawn', 'is_active' => false, 'published_at' => now()->subWeek()]);
    perfume(['slug' => 'orphan'], brand: Brand::factory()->inactive()->create());
    perfume(['slug' => 'no-size'])->variants()->update(['is_active' => false]);
    perfume(['slug' => 'draft', 'is_active' => false, 'published_at' => null]);

    $this->get('/en/products/withdrawn')->assertStatus(410)->assertInertia(fn (Assert $page) => $page->component('store/error')->where('status', 410));
    $this->get('/en/products/orphan')->assertStatus(410);
    $this->get('/en/products/no-size')->assertStatus(410);
    $this->get('/en/products/draft')->assertNotFound();
    $this->get('/en/products/does-not-exist')->assertNotFound();
});

test('a sold-out product stays reachable by its link when sold-out products are hidden from listings', function () {
    $settings = app(CatalogSettings::class);
    $settings->show_out_of_stock = false;
    $settings->save();
    perfume(['slug' => 'gone-for-now'], [50 => [50_000, 0]]);

    $this->get('/en/products/gone-for-now')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('product.inStock', false));
});

test('similar: same gender, same brand or family first, in stock first, never itself, owner count', function () {
    $settings = app(CatalogSettings::class);
    $settings->similar_products_count = 3;
    $settings->save();
    $brand = Brand::factory()->create();
    $product = perfume(['slug' => 'base', 'gender' => Gender::Women], brand: $brand);
    $sameBrand = perfume(['gender' => Gender::Women, 'published_at' => now()->subYear()], brand: $brand);
    $sameBrandSoldOut = perfume(['gender' => Gender::Women], [50 => [50_000, 0]], $brand);
    $other = perfume(['gender' => Gender::Women]);
    perfume(['gender' => Gender::Women, 'published_at' => now()->subYears(2)]);
    perfume(['gender' => Gender::Men], brand: $brand);

    $this->get('/en/products/base')->assertInertia(fn (Assert $page) => $page
        ->has('similar', 3)
        ->where('similar.0.id', $sameBrand->id)
        ->where('similar.1.id', $sameBrandSoldOut->id)
        ->where('similar.2.id', $other->id));
});

test('SEO: localized title + description fallbacks, canonical, JSON-LD with one offer per size, `<` escaped', function () {
    $brand = Brand::factory()->create(['name' => ['ar' => 'دار', 'en' => 'Maison']]);
    perfume([
        'slug' => 'night-rose',
        'name' => ['ar' => 'وردة الليل', 'en' => 'Night Rose</script><script>alert(1)</script>'],
        'description' => ['ar' => 'وصف', 'en' => 'A rose at night.'],
    ], [50 => [50_000, 1], 100 => [80_000, 0]], $brand);

    $this->get('/en/products/night-rose')->assertInertia(function (Assert $page) {
        $seo = $page->toArray()['props']['seo'];

        expect($seo['title'])->toBe('Night Rose</script><script>alert(1)</script> — Maison')
            ->and($seo['description'])->toBe('A rose at night.')
            ->and($seo['canonical'])->toBe(url('/en/products/night-rose'))
            // the escaped form of `<` (built from parts: the literal escape reads as `<` to tooling)
            ->and($seo['jsonLd'])->toContain('\\'.'u003C/script');
        expect($seo['jsonLd'])->not->toContain('</script');

        $ld = json_decode($seo['jsonLd'], true);
        $productLd = $ld['@graph'][0];
        expect($productLd['@type'])->toBe('Product')
            ->and($productLd['offers'])->toHaveCount(2)
            ->and($productLd['offers'][0])->toMatchArray(['price' => '50000', 'priceCurrency' => 'IQD', 'availability' => 'https://schema.org/InStock'])
            ->and($productLd['offers'][1]['availability'])->toBe('https://schema.org/OutOfStock')
            ->and($ld['@graph'][1]['@type'])->toBe('BreadcrumbList')
            ->and($ld['@graph'][1]['itemListElement'])->toHaveCount(4);
    });

    $this->get('/ar/products/night-rose')->assertInertia(fn (Assert $page) => $page
        ->where('seo.title', 'وردة الليل — دار')
        ->where('seo.canonical', url('/ar/products/night-rose')));
});

test('the heart knows the signed-in customer\'s own wishlist', function () {
    $product = perfume(['slug' => 'loved']);
    $user = User::factory()->create();
    $other = User::factory()->create();
    $item = new WishlistItem(['product_id' => $product->id]);
    $item->user_id = $other->id;
    $item->save();

    // one shared list of the customer's hearted product ids (cards and the product page read it)
    $this->actingAs($user)->get('/en/products/loved')->assertInertia(fn (Assert $page) => $page->where('wishlist', []));
    $this->actingAs($other)->get('/en/products/loved')->assertInertia(fn (Assert $page) => $page->where('wishlist', [$product->id]));
    $this->post('/en/logout');
    $this->get('/en/products/loved')->assertInertia(fn (Assert $page) => $page->where('wishlist', []));
});

test('similar: a fragrance family entered only in Arabic still matches', function () {
    $product = perfume(['slug' => 'woody', 'gender' => Gender::Men, 'fragrance_family' => ['ar' => 'خشبي']]);
    perfume(['gender' => Gender::Men, 'published_at' => now()->addMinute()]);
    $sameFamily = perfume(['gender' => Gender::Men, 'fragrance_family' => ['ar' => 'خشبي'], 'published_at' => now()->subYear()]);

    $this->get('/en/products/woody')->assertInertia(fn (Assert $page) => $page
        ->where('similar.0.id', $sameFamily->id));
});

// P10a-QA D-2: the admin form saves the SEO fields as JSON even when left empty ({"en": null});
// the page read them through the translatable accessor (a string) where it expected the array —
// every perfume created or edited in /admin answered 500
test('a perfume saved from the admin with empty SEO fields opens, and filled ones are used per language', function () {
    $product = perfume(['slug' => 'from-admin', 'name' => ['ar' => 'عطر اللوحة', 'en' => 'Panel Perfume']]);
    $product->forceFill(['seo_title' => ['en' => null], 'seo_description' => ['en' => null]])->save();

    $this->get('/ar/products/from-admin')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('seo.title', fn (string $title) => str_starts_with($title, 'عطر اللوحة — ')));

    $product->forceFill(['seo_title' => ['ar' => 'عنوان مخصص', 'en' => null], 'seo_description' => ['ar' => 'وصف مخصص']])->save();

    $this->get('/ar/products/from-admin')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('seo.title', 'عنوان مخصص')
        ->where('seo.description', 'وصف مخصص'));
    $this->get('/en/products/from-admin')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('seo.title', fn (string $title) => str_starts_with($title, 'Panel Perfume — ')));
});
