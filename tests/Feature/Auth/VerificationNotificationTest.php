<?php

use App\Models\User;
use App\Notifications\VerifyCustomerEmail;
use Illuminate\Support\Facades\Notification;

test('registration sends a verification email', function () {
    Notification::fake();

    $this->post(route('register.store', ['locale' => 'ar']), [
        'name' => 'Test User',
        'email' => 'new@example.com',
        'password' => 'password',
    ]);

    Notification::assertSentTo(User::where('email', 'new@example.com')->sole(), VerifyCustomerEmail::class);
});

test('an unverified customer can ask for the email again', function () {
    Notification::fake();
    $user = User::factory()->unverified()->create();

    $this->actingAs($user)->from('/ar/email/verify')
        ->post(route('verification.send', ['locale' => 'ar']))
        ->assertRedirect('/ar/email/verify');

    Notification::assertSentTo($user, VerifyCustomerEmail::class);
});

test('a verified customer is not sent another email', function () {
    Notification::fake();
    $user = User::factory()->create();

    $this->actingAs($user)->post(route('verification.send', ['locale' => 'ar']));

    Notification::assertNothingSent();
});
