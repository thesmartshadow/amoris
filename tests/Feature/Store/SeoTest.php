<?php

use App\Enums\Locale;
use App\Models\Admin;
use App\Models\Brand;
use App\Models\Category;
use App\Models\User;
use App\Settings\DisplaySettings;
use App\Settings\PolicySettings;
use App\Settings\StoreSettings;
use Inertia\Testing\AssertableInertia as Assert;

// P09 SEO: sitemap (both locales, hreflang, lastmod), robots, home canonical + Store/WebSite
// JSON-LD from the owner's settings, product JSON-LD, 410 for withdrawn items, X-Robots-Tag on
// private pages, the share image and per-brand descriptions.

test('the sitemap lists every indexable page in both languages with hreflang and lastmod', function () {
    $product = perfume(['slug' => 'royal-oud']);
    perfume(['slug' => 'withdrawn', 'is_active' => false, 'published_at' => now()->subWeek()]);
    Brand::factory()->inactive()->create(['slug' => 'gone-brand']);
    Category::factory()->create(['slug' => 'oud', 'is_active' => true]);
    $policies = app(PolicySettings::class);
    $policies->returns = ['ar' => 'نص الإرجاع', 'en' => ''];
    $policies->save();

    $response = $this->get('/sitemap.xml')->assertOk()->assertHeader('Content-Type', 'application/xml; charset=UTF-8');
    $xml = simplexml_load_string((string) $response->getContent());
    $xml->registerXPathNamespace('s', 'http://www.sitemaps.org/schemas/sitemap/0.9');
    $xml->registerXPathNamespace('x', 'http://www.w3.org/1999/xhtml');
    $locs = array_map('strval', $xml->xpath('//s:url/s:loc'));

    expect($locs)->toContain(url('/ar'), url('/en'), url('/ar/products/royal-oud'), url('/en/products/royal-oud'),
        url('/ar/collections/men'), url('/en/brands/'.$product->brand->slug), url('/ar/categories/oud'), url('/ar/policies/returns'))
        ->not->toContain(url('/ar/products/withdrawn'), url('/ar/brands/gone-brand'), url('/en/policies/returns'));

    $entry = $xml->xpath('//s:url[s:loc="'.url('/en/products/royal-oud').'"]')[0];
    $entry->registerXPathNamespace('x', 'http://www.w3.org/1999/xhtml');
    $links = collect($entry->xpath('x:link'))->mapWithKeys(fn ($l) => [(string) $l['hreflang'] => (string) $l['href']]);

    expect($links->all())->toBe(['ar' => url('/ar/products/royal-oud'), 'en' => url('/en/products/royal-oud'), 'x-default' => url('/ar/products/royal-oud')])
        ->and((string) $entry->lastmod)->toBe($product->updated_at->toAtomString());
});

test('x-default follows the owner\'s default language', function () {
    perfume(['slug' => 'royal-oud']);
    $display = app(DisplaySettings::class);
    $display->default_locale = Locale::En;
    $display->save();

    expect((string) $this->get('/sitemap.xml')->getContent())->toContain('hreflang="x-default" href="'.url('/en/products/royal-oud').'"');
    $this->get('/ar/products/royal-oud')->assertInertia(fn (Assert $page) => $page->where('shell.seo.defaultLocale', 'en'));
});

test('robots.txt points at the sitemap and keeps crawlers out of the admin; a staging copy blocks everything', function () {
    $this->get('/robots.txt')->assertOk()
        ->assertSee('Disallow: /admin')
        ->assertSee('Sitemap: '.url('/sitemap.xml'))
        ->assertDontSee('Disallow: /'.PHP_EOL);

    config(['amoris.seo.indexable' => false]);
    expect(trim((string) $this->get('/robots.txt')->getContent()))->toBe("User-agent: *\nDisallow: /");
});

test('the home page has a canonical and Store + WebSite JSON-LD from the owner\'s settings', function () {
    $store = app(StoreSettings::class);
    $store->name = ['ar' => 'أموريس للعطور', 'en' => 'AMORIS Fragrance'];
    $store->address = ['ar' => 'الحلة، شارع ٤٠', 'en' => 'Hillah, 40 Street'];
    $store->phones = ['07726230304', '0782 311 1800', 'not a phone'];
    $store->socials = ['instagram' => 'https://www.instagram.com/amoris.iraq', 'bad' => 'javascript:alert(1)'];
    $store->save();

    $this->get('/en')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('seo.canonical', url('/en'))
        ->where('seo.jsonLd', function (string $json): bool {
            $graph = json_decode($json, true)['@graph'];
            $shop = $graph[0];

            expect($shop['@type'])->toBe('Store')
                ->and($shop['name'])->toBe('AMORIS Fragrance')
                ->and($shop['telephone'])->toBe('+9647726230304')
                ->and(array_column($shop['contactPoint'], 'telephone'))->toBe(['+9647726230304', '+9647823111800'])
                ->and($shop['address'])->toBe(['@type' => 'PostalAddress', 'streetAddress' => 'Hillah, 40 Street', 'addressCountry' => 'IQ'])
                ->and($shop['sameAs'])->toBe(['https://www.instagram.com/amoris.iraq'])
                ->and($graph[1]['@type'])->toBe('WebSite')
                ->and($graph[1]['potentialAction']['target']['urlTemplate'])->toBe(url('/en/search').'?q={search_term_string}');

            return true;
        }));
});

test('product JSON-LD offers carry the sku, the condition and the store as seller', function () {
    $product = perfume(['slug' => 'royal-oud'], [50 => [50_000, 2]]);

    $this->get('/ar/products/royal-oud')->assertInertia(fn (Assert $page) => $page->where('seo.jsonLd', function (string $json) use ($product): bool {
        $offer = json_decode($json, true)['@graph'][0]['offers'][0];

        expect($offer['sku'])->toBe($product->variants->first()->sku)
            ->and($offer['itemCondition'])->toBe('https://schema.org/NewCondition')
            ->and($offer['seller']['@id'])->toBe(url('/ar').'#store')
            ->and($offer['priceCurrency'])->toBe('IQD');

        return true;
    }));
});

test('a withdrawn brand or category is Gone; an unknown one is Not Found', function () {
    // once public (a published product), then withdrawn → 410; a draft that never was → 404 (re-audit R9)
    $old = Brand::factory()->create(['slug' => 'old-house']);
    $product = perfume(['slug' => 'old-house-oud'], brand: $old);
    $old->forceFill(['is_active' => false])->save();
    $category = Category::factory()->create(['slug' => 'old-cat', 'is_active' => true]);
    $category->products()->attach($product);
    $category->forceFill(['is_active' => false])->save();
    Brand::factory()->inactive()->create(['slug' => 'draft-house']);
    Category::factory()->create(['slug' => 'draft-cat', 'is_active' => false]);

    $this->get('/ar/brands/old-house')->assertStatus(410);
    $this->get('/ar/categories/old-cat')->assertStatus(410);
    $this->get('/ar/brands/draft-house')->assertNotFound();
    $this->get('/ar/categories/draft-cat')->assertNotFound();
    $this->get('/ar/brands/never')->assertNotFound();
});

test('private pages say noindex in a header too (cart, sign-in, account, checkout, admin)', function () {
    $this->get('/ar/cart')->assertHeader('X-Robots-Tag', 'noindex');
    $this->get('/ar/login')->assertHeader('X-Robots-Tag', 'noindex');
    $customer = User::factory()->create();
    $this->actingAs($customer, 'web')->get('/ar/account')->assertOk()->assertHeader('X-Robots-Tag', 'noindex');
    $this->actingAs($customer, 'web')->get('/ar/checkout')->assertHeader('X-Robots-Tag', 'noindex');
    $this->get('/admin/login')->assertHeader('X-Robots-Tag', 'noindex, nofollow');
    $this->actingAs(Admin::factory()->owner()->create(), 'admin')->get('/admin')->assertHeader('X-Robots-Tag', 'noindex, nofollow');

    expect($this->get('/ar/products')->headers->has('X-Robots-Tag'))->toBeFalse();
});

test('every page shares the owner\'s share image (or the default card) and brand pages describe the brand', function () {
    $brand = Brand::factory()->create(['slug' => 'atelier', 'name' => ['ar' => 'أتيليه', 'en' => 'Atelier']]);
    perfume(['slug' => 'x'], brand: $brand);

    $this->get('/en/brands/atelier')->assertInertia(fn (Assert $page) => $page
        ->where('shell.seo.image', url('/og-default.png'))
        ->where('listing.description', 'Original Atelier perfumes at AMORIS: every size and price, cash on delivery across Iraq.'));
});

test('re-audit R3: the sitemap uses APP_URL whatever the Host header (one cached copy)', function () {
    perfume(['slug' => 'royal-oud']);

    $xml = (string) $this->get('http://evil-sub.localhost/sitemap.xml')->assertOk()->getContent();

    expect($xml)->toContain(rtrim((string) config('app.url'), '/').'/ar/products/royal-oud')->not->toContain('evil-sub');
});
