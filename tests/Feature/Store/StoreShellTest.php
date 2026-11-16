<?php

use App\Domain\Storefront\CurrentCart;
use App\Enums\ArabicDigits;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\ProductVariant;
use App\Models\User;
use App\Settings\ContentSettings;
use App\Settings\DisplaySettings;
use App\Settings\PolicySettings;
use Illuminate\Database\QueryException;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();
});

test('the shell carries the store settings the header and footer read, in the page locale', function () {
    $display = app(DisplaySettings::class);
    $display->arabic_digits = ArabicDigits::ArabicIndic;
    $display->save();

    $this->get('/ar')->assertInertia(fn (Assert $page) => $page
        ->where('shell.store.name', 'أموريس للعطور')
        ->where('shell.store.phones', ['07726230304', '07823111800'])
        ->where('shell.display.digits', 'arabic_indic')
        ->where('shell.display.currency', 'د.ع')
        ->where('shell.experience.enable3d', true)
        ->where('shell.experience.motionLevel', 'full')
        ->where('shell.announcement', null)
        ->where('shell.description', fn (string $text) => $text !== '')
        ->where('shell.policies', []));

    $this->get('/en')->assertInertia(fn (Assert $page) => $page
        ->where('shell.store.name', 'AMORIS Fragrance')
        ->where('shell.display.currency', 'IQD'));
});

test('the announcement shows only when active with text in the locale', function () {
    $content = app(ContentSettings::class);
    $content->announcement = ['active' => true, 'text' => ['ar' => 'توصيل مجاني', 'en' => ''], 'link' => '/ar/collections/men', 'color' => 'wine'];
    $content->save();

    $this->get('/ar')->assertInertia(fn (Assert $page) => $page
        ->where('shell.announcement', ['text' => 'توصيل مجاني', 'link' => '/ar/collections/men', 'color' => 'wine']));
    $this->get('/en')->assertInertia(fn (Assert $page) => $page->where('shell.announcement', null));
});

test('the language alternates keep the path and the query', function () {
    $this->get('/ar/collections/women?sort=price')->assertInertia(fn (Assert $page) => $page
        ->where('alternates.ar', url('/ar/collections/women?sort=price'))
        ->where('alternates.en', url('/en/collections/women?sort=price')));

    $this->get('/en')->assertInertia(fn (Assert $page) => $page->where('alternates.ar', url('/ar')));
});

test('the signed-in user is shared with the fields the UI reads only', function () {
    $user = User::factory()->create(['name' => 'Zainab']);

    $this->actingAs($user)->get('/en')->assertInertia(fn (Assert $page) => $page
        ->where('auth.user', ['id' => $user->id, 'name' => 'Zainab', 'email' => $user->email, 'email_verified_at' => $user->email_verified_at?->toISOString()]));
    $this->app['auth']->forgetGuards();
    $this->get('/en')->assertInertia(fn (Assert $page) => $page->where('auth.user', null));
});

test('the cart count is the number of bottles in the visitor\'s own database cart', function () {
    $user = User::factory()->create();
    $cart = Cart::query()->forceCreate(['user_id' => $user->id]);
    CartItem::query()->forceCreate(['cart_id' => $cart->id, 'variant_id' => ProductVariant::factory()->create()->id, 'qty' => 2]);
    CartItem::query()->forceCreate(['cart_id' => $cart->id, 'variant_id' => ProductVariant::factory()->create()->id, 'qty' => 1]);
    $token = (string) Str::uuid();
    $guest = Cart::query()->forceCreate(['session_token' => $token]);
    CartItem::query()->forceCreate(['cart_id' => $guest->id, 'variant_id' => ProductVariant::factory()->create()->id, 'qty' => 4]);

    $this->get('/en')->assertInertia(fn (Assert $page) => $page->where('cartCount', 0));
    $this->withSession([CurrentCart::SESSION_KEY => $token])->get('/en')->assertInertia(fn (Assert $page) => $page->where('cartCount', 4));
    $this->actingAs($user)->get('/en')->assertInertia(fn (Assert $page) => $page->where('cartCount', 3));
});

test('a policy has a page and a footer link only when it has text', function () {
    $this->get('/ar/policies/returns')->assertNotFound();

    $policies = app(PolicySettings::class);
    $policies->returns = ['ar' => "السطر الأول.\n\nالسطر الثاني.", 'en' => ''];
    $policies->save();

    $this->get('/ar/policies/returns')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('store/policy')
        ->where('paragraphs', ['السطر الأول.', 'السطر الثاني.'])
        ->where('shell.policies', ['returns']));
    $this->get('/en/policies/returns')->assertNotFound();
    $this->get('/ar/policies/unknown')->assertNotFound();
});

test('storefront errors use the brand page with the real status, in the URL locale', function () {
    $this->get('/en/products/not-built-yet')->assertNotFound()->assertInertia(fn (Assert $page) => $page
        ->component('store/error')
        ->where('status', 404)
        ->where('locale', 'en')
        ->where('dir', 'ltr'));

    $this->get('/fr/anything')->assertNotFound()->assertInertia(fn (Assert $page) => $page
        ->component('store/error')
        ->where('locale', 'ar'));
});

test('a server error shows the brand 500 page when debug is off, never the stack trace', function () {
    config(['app.debug' => false]);
    Route::middleware('web')->get('/ar/__boom', fn () => throw new RuntimeException('secret detail'));

    $this->get('/ar/__boom')->assertStatus(500)->assertDontSee('secret detail')->assertInertia(fn (Assert $page) => $page
        ->component('store/error')
        ->where('status', 500));
});

test('the admin panel keeps its own error responses', function () {
    $response = $this->get('/admin/does-not-exist');

    expect($response->status())->toBeIn([302, 404])
        ->and($response->headers->get('X-Inertia'))->toBeNull();
    expect((string) $response->getContent())->not->toContain('store/error');
});

test('a database failure gets Laravel\'s static 500, never a brand page that needs the database', function () {
    config(['app.debug' => false]);
    Route::middleware('web')->get('/ar/__db-down', fn () => throw new QueryException('pgsql', 'select 1', [], new PDOException('connection refused')));

    $response = $this->get('/ar/__db-down')->assertStatus(500);

    expect($response->headers->get('X-Inertia'))->toBeNull()
        ->and((string) $response->getContent())->not->toContain('store/error')
        ->not->toContain('connection refused');
});

test('the night tier override (?tier=) exists in the local environment only', function () {
    $this->get('/ar?tier=low')->assertInertia(fn (Assert $page) => $page->missing('nightDev'));

    $this->app->detectEnvironment(fn () => 'local');
    $this->get('/ar?tier=low')->assertInertia(fn (Assert $page) => $page->where('nightDev.tier', 'low'));
    $this->get('/ar?tier=ultra')->assertInertia(fn (Assert $page) => $page->where('nightDev.tier', null));
});
