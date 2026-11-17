<?php

use App\Models\User;
use Illuminate\Support\Facades\Notification;

/*
 * Rate limits (DOMAIN §6.6) and the way back after signing in (no open redirect).
 */

test('registration is limited per address', function () {
    foreach (range(1, 3) as $i) {
        $this->post('/ar/register', ['name' => 'x', 'email' => "bad{$i}", 'password' => 'short'])->assertSessionHasErrors();
    }

    $this->post('/ar/register', ['name' => 'x', 'email' => 'bad4', 'password' => 'short'])->assertTooManyRequests();
});

test('reset links are limited per email, whether or not it has an account', function (bool $exists) {
    Notification::fake();
    if ($exists) {
        User::factory()->create(['email' => 'someone@example.com']);
    }

    $this->post('/ar/forgot-password', ['email' => 'someone@example.com'])->assertSessionHasNoErrors();
    $this->post('/ar/forgot-password', ['email' => 'someone@example.com'])->assertTooManyRequests();
    // another email from the same address still works
    $this->post('/ar/forgot-password', ['email' => 'other@example.com'])->assertSessionHasNoErrors();
})->with(['existing account' => true, 'no account' => false]);

test('reset attempts are limited per address', function () {
    foreach (range(1, 5) as $i) {
        $this->post('/ar/reset-password', ['token' => 'nope', 'email' => 'a@example.com', 'password' => 'whatever-123']);
    }

    $this->post('/ar/reset-password', ['token' => 'nope', 'email' => 'a@example.com', 'password' => 'whatever-123'])->assertTooManyRequests();
});

test('sign-in is limited per account and address', function () {
    $user = User::factory()->create();
    foreach (range(1, 5) as $i) {
        $this->post('/ar/login', ['email' => $user->email, 'password' => 'wrong']);
    }

    $this->post('/ar/login', ['email' => $user->email, 'password' => 'password'])->assertTooManyRequests();
    $this->assertGuest('web');
});

test('account writes are limited per customer', function () {
    $user = User::factory()->create();
    foreach (range(1, 20) as $i) {
        $this->actingAs($user)->put('/ar/account/profile', ['name' => "n{$i}", 'email' => $user->email]);
    }

    $this->actingAs($user)->put('/ar/account/profile', ['name' => 'n', 'email' => $user->email])->assertTooManyRequests();
});

test('after signing in, only a storefront page of this site is followed', function (string $intended, string $expected) {
    $user = User::factory()->create();

    $this->withSession(['url.intended' => $intended])
        ->post('/ar/login', ['email' => $user->email, 'password' => 'password'])
        ->assertRedirect($expected);
})->with([
    'storefront page' => [fn () => url('/ar/products/oud?size=50'), '/ar/products/oud?size=50'],
    'another site' => ['https://evil.example/ar/account', '/ar/account'],
    'protocol relative' => ['//evil.example/ar', '/ar/account'],
    'admin panel' => [fn () => url('/admin'), '/ar/account'],
    'dot segments' => [fn () => url('/ar/../admin'), '/ar/account'],
    'auth page' => [fn () => url('/ar/login'), '/ar/account'],
    'backslash' => ['/\\evil.example', '/ar/account'],
]);

test('the wishlist sign-in link keeps only a storefront return path', function () {
    $user = User::factory()->create();

    $this->get('/en/wishlist/sign-in?return='.rawurlencode('https://evil.example/en'))->assertRedirect('/en/login');
    $this->post('/en/login', ['email' => $user->email, 'password' => 'password'])->assertRedirect('/en');
});

test('a password changed elsewhere signs this session out', function () {
    $user = User::factory()->create();
    $this->post('/ar/login', ['email' => $user->email, 'password' => 'password']);
    $this->get('/ar/account')->assertOk();

    // the password is changed on another device
    $user->forceFill(['password' => 'a-brand-new-password'])->save();
    $this->app['auth']->forgetGuards();

    $this->get('/ar/account')->assertRedirect('/ar/login');
    $this->assertGuest('web');
});

test('a rate-limited form stays on the page with the limit next to the field', function () {
    $user = User::factory()->create();
    foreach (range(1, 5) as $i) {
        $this->post('/ar/login', ['email' => $user->email, 'password' => 'wrong']);
    }

    $this->from('/ar/login')->withHeaders(['X-Inertia' => 'true'])
        ->post('/ar/login', ['email' => $user->email, 'password' => 'wrong'])
        ->assertRedirect('/ar/login')
        ->assertSessionHasErrors('email');

    expect(session('errors')->first('email'))->toMatch('/\p{Arabic}/u')->toMatch('/\d/');
});

test('a verified customer asking for another link goes to their account in the page language', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->post('/en/email/verification-notification')->assertRedirect('/en/account');
});

test('a rate-limited add to cart says so where the product page shows cart errors', function () {
    $variant = perfume(['slug' => 'oud'], [50 => [50_000, 50]])->variants()->sole();
    foreach (range(1, 30) as $i) {
        $this->post('/en/cart/items', ['variant' => $variant->id, 'qty' => 1]);
    }

    $this->from('/en/products/oud')->withHeaders(['X-Inertia' => 'true'])
        ->post('/en/cart/items', ['variant' => $variant->id, 'qty' => 1])
        ->assertRedirect('/en/products/oud')
        ->assertSessionHasErrors('cart');
});
