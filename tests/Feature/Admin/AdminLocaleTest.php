<?php

use App\Models\Admin;
use Database\Seeders\PermissionSeeder;

// Filament renders <html> attributes on separate lines, hence the regex.
test('the admin panel is arabic and rtl even when the app default is english', function () {
    config(['app.locale' => 'en']);

    $response = $this->get('/admin/login')->assertOk();

    expect($response->getContent())->toMatch('/<html\s[^>]*lang="ar"\s+dir="rtl"/');
    $response->assertSee('الدخول إلى حسابك');
});

test('the admin panel locale is configurable', function () {
    config(['app.admin_locale' => 'en']);

    $response = $this->get('/admin/login')->assertOk();

    expect($response->getContent())->toMatch('/<html\s[^>]*lang="en"\s+dir="ltr"/');
});

test('an admin switches the panel to english for their session and back', function () {
    $this->actingAs(Admin::factory()->create(), 'admin');

    $this->from('/admin')->post('/admin/locale', ['locale' => 'en'])->assertRedirect('/admin');
    expect($this->get('/admin')->assertOk()->getContent())->toMatch('/<html\s[^>]*lang="en"\s+dir="ltr"/');

    $this->post('/admin/locale', ['locale' => 'ar']);
    expect($this->get('/admin')->assertOk()->getContent())->toMatch('/<html\s[^>]*lang="ar"\s+dir="rtl"/');
});

test('the locale switch accepts only supported locales and needs a signed-in admin', function () {
    $this->post('/admin/locale', ['locale' => 'en'])->assertRedirect('/admin/login');

    $this->actingAs(Admin::factory()->create(), 'admin');
    $this->post('/admin/locale', ['locale' => 'fr'])->assertSessionHasErrors('locale');
    expect(session('admin_locale'))->toBeNull();
});

test('a session value that is not a supported locale falls back to arabic', function () {
    $this->actingAs(Admin::factory()->create(), 'admin');

    $response = $this->withSession(['admin_locale' => 'xx'])->get('/admin')->assertOk();
    expect($response->getContent())->toMatch('/<html\s[^>]*lang="ar"\s+dir="rtl"/');
});

test('after the english switch the sidebar groups are english too', function () {
    $this->seed(PermissionSeeder::class);
    $this->actingAs(owner(), 'admin');

    $this->post('/admin/locale', ['locale' => 'en']);
    $this->get('/admin')->assertOk()->assertSee('Store content')->assertDontSee('محتوى المتجر')->assertSee('Governorates and delivery fees');

    $this->post('/admin/locale', ['locale' => 'ar']);
    $this->get('/admin')->assertOk()->assertSee('محتوى المتجر');
});
