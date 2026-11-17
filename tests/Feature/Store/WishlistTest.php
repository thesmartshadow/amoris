<?php

use App\Http\Controllers\Store\WishlistSignIn;
use App\Models\User;
use App\Models\WishlistItem;

test('a guest heart asks to sign in, then returns to the page they were on', function () {
    $this->get('/en/wishlist/sign-in?return='.rawurlencode('/en/products/oud?size=100'))
        ->assertRedirect(route('login'));

    expect(session('url.intended'))->toBe(url('/en/products/oud?size=100'));
});

test('only a storefront path is a way back (no open redirect)', function (string $return) {
    $this->get('/ar/wishlist/sign-in?return='.rawurlencode($return))->assertRedirect(route('login'));

    expect(session('url.intended'))->toBe(url('/ar'));
})->with([
    'another site' => 'https://evil.example/ar',
    'protocol-relative' => '//evil.example/ar',
    'encoded slashes' => '/ar/%2F%2Fevil.example',
    'backslash' => '/ar\\evil',
    'admin' => '/admin',
    'javascript' => 'javascript:alert(1)',
    'dot segments' => '/ar/../admin',
    'encoded dot segments' => '/ar/%2E%2E/admin',
]);

test('the store-path rule accepts listings with their filters', function () {
    expect(WishlistSignIn::isStorePath('/ar/collections/men?brand=a,b&sort=price_asc'))->toBeTrue()
        ->and(WishlistSignIn::isStorePath('/en'))->toBeTrue();
});

test('a signed-in customer toggles their own heart; a guest is sent to sign in', function () {
    perfume(['slug' => 'oud']);
    $user = User::factory()->create();

    $this->post('/en/wishlist/oud')->assertRedirect(route('login'));

    $this->actingAs($user)->from('/en/products/oud')->post('/en/wishlist/oud')->assertRedirect('/en/products/oud');
    expect(WishlistItem::query()->where('user_id', $user->id)->count())->toBe(1);

    $this->actingAs($user)->post('/en/wishlist/oud');
    expect(WishlistItem::query()->count())->toBe(0);

    $this->actingAs($user)->post('/en/wishlist/not-on-sale')->assertNotFound();
});
