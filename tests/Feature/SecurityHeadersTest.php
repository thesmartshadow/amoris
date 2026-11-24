<?php

use App\Filament\Support\InitialsAvatarProvider;
use App\Http\Middleware\SecurityHeaders;
use App\Models\Admin;
use App\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Vite;
use Illuminate\Testing\TestResponse;

// P09 (DOMAIN §6.8): security headers on every response; nonce CSP on HTML (store: strict-dynamic,
// admin: + unsafe-eval for Alpine/Livewire); HSTS only in production over HTTPS.

beforeEach(function () {
    // the Vite dev server (public/hot) turns the CSP off; tests always see the production policy
    Vite::useHotFile(storage_path('framework/testing/no-vite-hot'));
});

function cspOf(TestResponse $response): string
{
    return (string) $response->headers->get('Content-Security-Policy');
}

test('store pages send the security headers and a nonce CSP whose nonce is on every inline script', function () {
    $response = $this->get('/ar')->assertOk();
    $csp = cspOf($response);

    preg_match("/'nonce-([^']+)'/", $csp, $m);
    $nonce = $m[1] ?? '';
    $html = (string) $response->getContent();
    preg_match_all('/<script(?![^>]*type="application\/(?:ld\+)?json")[^>]*>/', $html, $scripts);

    expect($response->headers->get('X-Frame-Options'))->toBe('DENY')
        ->and($response->headers->get('X-Content-Type-Options'))->toBe('nosniff')
        ->and($response->headers->get('Referrer-Policy'))->toBe('strict-origin-when-cross-origin')
        ->and($response->headers->get('Permissions-Policy'))->toContain('camera=()')
        ->and($response->headers->get('Cross-Origin-Opener-Policy'))->toBe('same-origin')
        ->and($response->headers->has('Strict-Transport-Security'))->toBeFalse()
        ->and($nonce)->toHaveLength(40)
        ->and($csp)->toContain("'strict-dynamic'", "frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'", "worker-src 'self' blob:")
        ->and($csp)->not->toContain('unsafe-eval')
        ->and($html)->toContain('<meta property="csp-nonce" nonce="'.$nonce.'">')
        ->and($scripts[0])->not->toBeEmpty();

    foreach ($scripts[0] as $tag) {
        expect($tag)->toContain('nonce="'.$nonce.'"');
    }

    // a fresh nonce per response
    expect(cspOf($this->get('/ar')))->not->toContain($nonce);
});

test('the admin gets its own policy (Alpine/Livewire need unsafe-eval) and cannot be framed', function () {
    $response = $this->get('/admin/login')->assertOk();

    expect(cspOf($response))->toContain("'unsafe-eval'", "frame-ancestors 'none'")
        ->not->toContain('strict-dynamic')
        ->and($response->headers->get('X-Frame-Options'))->toBe('DENY');

    $this->actingAs(Admin::factory()->owner()->create(), 'admin');
    $order = Order::factory()->create();
    $print = $this->get("/admin/orders/{$order->id}/print")->assertOk();
    preg_match("/'nonce-([^']+)'/", cspOf($print), $m);
    expect((string) $print->getContent())->toContain('<script nonce="'.$m[1].'">')->not->toContain('onclick=');
});

test('JSON answers carry the headers but no CSP', function () {
    $response = $this->getJson('/ar/search/suggest?q=ro')->assertOk();

    expect($response->headers->get('X-Content-Type-Options'))->toBe('nosniff')
        ->and($response->headers->has('Content-Security-Policy'))->toBeFalse();
});

test('HSTS and upgrade-insecure-requests only in production over HTTPS', function () {
    app()->detectEnvironment(fn () => 'production');

    $request = Request::create('https://amoris.test/ar');
    $response = (new SecurityHeaders)->handle($request, fn () => response('<p>x</p>', 200, ['Content-Type' => 'text/html; charset=UTF-8']));

    expect($response->headers->get('Strict-Transport-Security'))->toBe('max-age=31536000; includeSubDomains')
        ->and($response->headers->get('Content-Security-Policy'))->toContain('upgrade-insecure-requests');

    $plain = (new SecurityHeaders)->handle(Request::create('http://amoris.test/ar'), fn () => response('x', 200, ['Content-Type' => 'text/html']));
    expect($plain->headers->has('Strict-Transport-Security'))->toBeFalse();
});

test('the report-only switch sends the policy without enforcing it', function () {
    config(['amoris.security.csp_report_only' => true]);
    $response = $this->get('/ar')->assertOk();

    expect($response->headers->has('Content-Security-Policy'))->toBeFalse()
        ->and($response->headers->get('Content-Security-Policy-Report-Only'))->toContain("'strict-dynamic'");
});

test('the unencrypted appearance cookie reaches the inline script only as a known value', function () {
    $html = (string) $this->withUnencryptedCookie('appearance', 'dark\\')->get('/ar')->getContent();

    expect($html)->toContain("const appearance = 'system';")->not->toContain('dark\\');
});

test('admin avatars are drawn locally, never fetched from a third party', function () {
    $owner = Admin::factory()->owner()->create(['name' => 'زينب علي']);
    $html = (string) $this->actingAs($owner, 'admin')->get('/admin')->assertOk()->getContent();

    expect($html)->not->toContain('ui-avatars.com')
        ->and(base64_decode((string) str((string) app(InitialsAvatarProvider::class)->get($owner))->after('base64,')))->toContain('زع');
});

test('unused Filament export/import downloads answer 404, not a 500', function () {
    $this->get('/filament/exports/1/download')->assertNotFound();
    $this->get('/filament/imports/1/failed-rows/download')->assertNotFound();
});

test('Inertia devtools (it records page props) are off unless explicitly enabled', function () {
    expect(config('inertia.devtools.enabled'))->toBeFalse();
});

test('re-audit R4: a response without a Content-Type yet (unmatched-URL 404 under FPM) still gets the CSP', function () {
    $response = (new SecurityHeaders)->handle(Request::create('http://amoris.test/nope'), function () {
        $r = response('<p>x</p>', 404);
        $r->headers->remove('Content-Type');

        return $r;
    });

    expect($response->headers->get('Content-Security-Policy'))->toContain("'strict-dynamic'");
});
