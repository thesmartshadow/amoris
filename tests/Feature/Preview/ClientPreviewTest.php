<?php

use App\Enums\AdminRole;
use App\Enums\OrderStatus;
use App\Http\Middleware\SecurityHeaders;
use App\Models\Admin;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Settings\PolicySettings;
use Database\Seeders\PreviewSeeder;
use Database\Seeders\SampleCatalogSeeder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Vite;
use Inertia\Testing\AssertableInertia as Assert;

// The client preview on Render (AMORIS_PREVIEW, docs/PREVIEW-RENDER.md): demo data, a banner, the
// production security headers — and none of it ever in production.

beforeEach(function () {
    Vite::useHotFile(storage_path('framework/testing/no-vite-hot'));
});

/** The preview as the config sees it (APP_ENV stays `testing`: TrustHosts would otherwise pin hosts). */
function previewOn(): void
{
    config([
        'amoris.preview.enabled' => true,
        'amoris.preview.owner' => ['name' => 'مالك المتجر', 'email' => 'Owner@Preview.test', 'password' => 'Preview-owner-pass-1', 'totp_secret' => 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP'],
        'amoris.preview.customer' => ['name' => 'زبون تجريبي', 'email' => 'client@preview.test', 'password' => 'preview-customer-1'],
    ]);
}

test('the preview reset refuses production even when the preview is switched on', function () {
    app()->detectEnvironment(fn () => 'production');
    config(['amoris.preview.enabled' => true]);
    $order = Order::factory()->create();

    $this->artisan('amoris:preview-reset', ['--force' => true])
        ->expectsOutputToContain('APP_ENV=production')
        ->assertFailed();

    expect(Order::query()->whereKey($order->id)->exists())->toBeTrue();
});

test('the preview reset refuses a copy that is not the preview', function () {
    $order = Order::factory()->create();

    $this->artisan('amoris:preview-reset', ['--force' => true])
        ->expectsOutputToContain('AMORIS_PREVIEW is not on')
        ->assertFailed();

    expect(Order::query()->whereKey($order->id)->exists())->toBeTrue();
});

test('the preview and demo seeders refuse production even when the preview is switched on', function (string $seeder) {
    app()->detectEnvironment(fn () => 'production');
    config(['amoris.preview.enabled' => true]);

    expect(fn () => app($seeder)->setContainer(app())->__invoke())->toThrow(RuntimeException::class);
    expect(Product::query()->count())->toBe(0);
})->with([PreviewSeeder::class, SampleCatalogSeeder::class]);

test('the preview seeder loads the demo store: the client accounts from the environment, the owner already enrolled in an authenticator app, orders in every status', function () {
    previewOn();

    app(PreviewSeeder::class)->setContainer(app())->__invoke();

    $owner = Admin::query()->where('email', 'owner@preview.test')->sole();
    expect($owner->role)->toBe(AdminRole::Owner)
        ->and($owner->is_active)->toBeTrue()
        ->and($owner->hasMultiFactor())->toBeTrue()
        ->and($owner->app_authentication_secret)->toBe('JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP')
        ->and(Hash::check('Preview-owner-pass-1', $owner->password))->toBeTrue();

    $client = User::query()->where('email', 'client@preview.test')->sole();
    expect(Hash::check('preview-customer-1', $client->password))->toBeTrue()
        ->and($client->orders()->count())->toBe(2)
        ->and($client->addresses()->count())->toBe(1);

    expect(Order::query()->pluck('status')->map(fn (OrderStatus $status) => $status->value)->unique()->sort()->values()->all())
        ->toBe(['cancelled', 'completed', 'confirmed', 'new', 'preparing']);

    $house = Product::query()->whereHas('brand', fn ($query) => $query->where('is_house', true))->with('variants')->get();
    expect($house)->toHaveCount(2)
        ->and($house->every(fn (Product $product) => $product->is_featured && $product->variants->sum('stock') > 0))->toBeTrue()
        ->and(app(PolicySettings::class)->terms['ar'])->toContain('نص تجريبي');
});

test('without the demo accounts configured the preview still seeds the store, and says what is missing', function () {
    previewOn();
    config(['amoris.preview.owner.email' => null, 'amoris.preview.customer.password' => '']);

    $this->artisan('db:seed', ['--class' => PreviewSeeder::class, '--force' => true])
        ->expectsOutputToContain('PREVIEW_OWNER_EMAIL')
        ->expectsOutputToContain('PREVIEW_CUSTOMER_EMAIL')
        ->assertSuccessful();

    expect(Admin::query()->count())->toBe(0)
        ->and(Product::query()->count())->toBeGreaterThan(0);
});

test('the store and the admin show the preview banner only in the preview', function () {
    $this->get('/ar')->assertOk()->assertInertia(fn (Assert $page) => $page->missing('preview'));
    $this->get('/admin/login')->assertOk()->assertDontSee('data-testid="preview-banner"', false);

    previewOn();

    $this->get('/ar')->assertOk()->assertInertia(fn (Assert $page) => $page->where('preview', true));
    $this->get('/admin/login')->assertOk()->assertSee('نسخة معاينة — البيانات للعرض فقط');
});

test('the preview sends the production HTTPS headers (HSTS, upgrade-insecure-requests)', function () {
    previewOn();

    $response = (new SecurityHeaders)->handle(Request::create('https://amoris.test/ar'), fn () => response('<p>x</p>', 200, ['Content-Type' => 'text/html; charset=UTF-8']));

    expect($response->headers->get('Strict-Transport-Security'))->toBe('max-age=31536000; includeSubDomains')
        ->and($response->headers->get('Content-Security-Policy'))->toContain('upgrade-insecure-requests');
});
