<?php

use App\Models\User;

test('the registration page renders in both languages', function (string $locale) {
    $this->get(route('register', ['locale' => $locale]))->assertOk();
})->with(['ar', 'en']);

test('a customer registers without a confirmation field and lands on the account', function () {
    $this->post(route('register.store', ['locale' => 'ar']), [
        'name' => 'Test User',
        'email' => 'Test@Example.com',
        'password' => 'password',
    ])->assertSessionHasNoErrors()->assertRedirect(route('store.account', ['locale' => 'ar']));

    $user = User::query()->sole();
    expect($user->email)->toBe('test@example.com');
    $this->assertAuthenticatedAs($user, 'web');
});

test('short passwords are refused with an Arabic message', function () {
    $this->post(route('register.store', ['locale' => 'ar']), [
        'name' => 'Test User',
        'email' => 'test@example.com',
        'password' => 'short',
    ])->assertSessionHasErrors('password');

    expect(session('errors')->first('password'))->toMatch('/\p{Arabic}/u');
    $this->assertGuest('web');
});
