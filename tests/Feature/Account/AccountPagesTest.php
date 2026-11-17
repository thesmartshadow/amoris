<?php

use App\Models\Address;
use App\Models\Governorate;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('every auth page renders its storefront component', function (string $url, string $component) {
    $this->get($url)->assertOk()->assertInertia(fn (Assert $page) => $page->component($component));
})->with([
    ['/ar/login', 'store/auth/login'],
    ['/en/register', 'store/auth/register'],
    ['/ar/forgot-password', 'store/auth/forgot-password'],
    ['/ar/reset-password/some-token?email=a@example.com', 'store/auth/reset-password'],
]);

test('every account page renders its storefront component', function (string $path, string $component) {
    $user = User::factory()->unverified()->create();
    $address = Address::factory()->for($user)->create();

    $this->actingAs($user)->get(str_replace('{address}', (string) $address->id, $path))
        ->assertOk()->assertInertia(fn (Assert $page) => $page->component($component));
})->with([
    ['/ar/account', 'store/account/overview'],
    ['/ar/account/profile', 'store/account/profile'],
    ['/ar/account/addresses', 'store/account/addresses'],
    ['/en/account/addresses/new', 'store/account/address-form'],
    ['/ar/account/addresses/{address}/edit', 'store/account/address-form'],
    ['/ar/account/orders', 'store/account/orders'],
    ['/ar/wishlist', 'store/account/wishlist'],
    ['/ar/email/verify', 'store/auth/verify-email'],
]);

test('guests asking for an account page sign in first and come back to it', function () {
    $this->get('/ar/account/addresses')->assertRedirect('/ar/login');

    $user = User::factory()->create();
    $this->post('/ar/login', ['email' => $user->email, 'password' => 'password'])
        ->assertRedirect('/ar/account/addresses');
});

test('Arabic validation messages name the field in Arabic, never by its key', function () {
    $user = User::factory()->create();
    Governorate::factory()->create();

    $this->actingAs($user)->from('/ar/account/addresses/new')->post('/ar/account/addresses', [])
        ->assertSessionHasErrors(['recipient_name', 'phone', 'governorate_id', 'area', 'address_line']);

    foreach (session('errors')->getBag('default')->all() as $message) {
        expect($message)->toMatch('/\p{Arabic}/u')->not->toContain('_');
    }
});
