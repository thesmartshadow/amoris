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
