<?php

// P10a: one switch (APP_STAGING) puts the whole copy behind HTTP basic auth — storefront, admin,
// Livewire, robots, sitemap — except the health check, marks every response noindex and makes
// robots.txt disallow everything. nginx applies the same gate to static files (curl-checked on the
// running production stack, docs/RUNBOOK.md §Staging).

function staging(bool $on = true, ?string $password = 'uat-pass-2026'): void
{
    config([
        'amoris.staging.enabled' => $on,
        'amoris.staging.user' => 'uat',
        'amoris.staging.password' => $password,
    ]);
}

function basic(string $user, string $password): array
{
    return ['Authorization' => 'Basic '.base64_encode("{$user}:{$password}")];
}

test('off: the store answers normally and stays indexable', function () {
    staging(false);

    $this->get('/ar')->assertOk()->assertHeaderMissing('WWW-Authenticate');
    expect((string) $this->get('/ar')->headers->get('X-Robots-Tag'))->not->toContain('noindex');
    $this->get('/robots.txt')->assertOk()->assertSee('Sitemap:');
});

test('on: every page, the admin, Livewire, robots and the sitemap ask for the password', function (string $method, string $uri) {
    staging();

    $this->call($method, $uri)
        ->assertUnauthorized()
        ->assertHeader('WWW-Authenticate', 'Basic realm="AMORIS staging", charset="UTF-8"')
        ->assertHeader('X-Robots-Tag', 'noindex, nofollow');
})->with([
    ['GET', '/ar'],
    ['GET', '/en/products'],
    ['GET', '/admin/login'],
    ['POST', '/livewire/update'],
    ['GET', '/robots.txt'],
    ['GET', '/sitemap.xml'],
    ['GET', '/ar/login'],
]);

test('on: a wrong password is refused, the right one opens the copy, marked noindex', function () {
    staging();

    $this->get('/ar', basic('uat', 'wrong'))->assertUnauthorized();
    $this->get('/ar', basic('someone', 'uat-pass-2026'))->assertUnauthorized();

    $this->get('/ar', basic('uat', 'uat-pass-2026'))->assertOk()->assertHeader('X-Robots-Tag', 'noindex, nofollow');
    $this->get('/robots.txt', basic('uat', 'uat-pass-2026'))->assertOk()
        ->assertSee("User-agent: *\nDisallow: /", false)
        ->assertDontSee('Sitemap:');
});

test('on: the health check stays open for the uptime monitor', function () {
    staging();

    $this->get('/up')->assertOk();
});

test('on without a configured password nothing gets in', function () {
    staging(password: null);

    $this->get('/ar', basic('uat', ''))->assertUnauthorized();
});
