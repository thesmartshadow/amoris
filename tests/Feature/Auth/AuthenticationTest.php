<?php

use App\Models\User;
use Illuminate\Support\Facades\RateLimiter;

test('the sign-in page renders in both languages', function (string $locale) {
    $this->get(route('login', ['locale' => $locale]))->assertOk();
})->with(['ar', 'en']);

test('customers sign in and land on their account', function () {
    $user = User::factory()->create();

    $this->post(route('login.store', ['locale' => 'ar']), [
        'email' => $user->email,
        'password' => 'password',
    ])->assertRedirect(route('store.account', ['locale' => 'ar']));

    $this->assertAuthenticatedAs($user, 'web');
});

test('a wrong password does not sign in', function () {
    $user = User::factory()->create();

    $this->post(route('login.store', ['locale' => 'en']), [
        'email' => $user->email,
        'password' => 'wrong-password',
    ])->assertSessionHasErrors('email');

    $this->assertGuest('web');
});

test('signing out returns to the store home in the same language', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->post(route('logout', ['locale' => 'en']))
        ->assertRedirect(route('store.home', ['locale' => 'en']));

    $this->assertGuest('web');
});

test('sign-in attempts are rate limited per email and address', function () {
    $user = User::factory()->create();

    RateLimiter::increment(md5('login'.'login:'.$user->email.'|127.0.0.1'), amount: 5);

    $this->post(route('login.store', ['locale' => 'ar']), [
        'email' => $user->email,
        'password' => 'wrong-password',
    ])->assertTooManyRequests();
});

test('the starter kit URLs redirect to the localized pages', function (string $from, string $to) {
    $this->get($from)->assertRedirect($to);
})->with([
    ['/login', '/ar/login'],
    ['/register', '/ar/register'],
    ['/forgot-password', '/ar/forgot-password'],
    ['/dashboard', '/ar/account'],
    ['/settings/profile', '/ar/account/profile'],
]);
