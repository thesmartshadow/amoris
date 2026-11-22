<?php

use App\Models\Order;
use App\Models\User;
use App\Notifications\VerifyCustomerEmail;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;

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

test('the success page offers the link again to an unverified customer, once a minute', function () {
    Notification::fake();
    $user = User::factory()->unverified()->create();
    $order = Order::factory()->for($user)->create();
    $done = "/ar/checkout/done/{$order->number}";

    $this->actingAs($user)->get($done)->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('auth.user.email_verified_at', null));

    $this->from($done)->post(route('verification.send', ['locale' => 'ar']))
        ->assertRedirect($done)->assertSessionHas('status', 'verification-link-sent');
    // a second tap within the minute: said on the page, no second email
    $this->from($done)->withHeader('X-Inertia', 'true')->post(route('verification.send', ['locale' => 'ar']))
        ->assertRedirect($done)->assertSessionHasErrors('throttle');

    Notification::assertSentToTimes($user, VerifyCustomerEmail::class, 1);
});

test('a verified customer\'s success and order pages carry the verified email', function () {
    $user = User::factory()->create();
    $order = Order::factory()->for($user)->create();

    $this->actingAs($user)->get("/ar/checkout/done/{$order->number}")->assertOk()
        ->assertInertia(fn (Assert $page) => $page->whereNot('auth.user.email_verified_at', null));
    $this->get("/ar/account/orders/{$order->number}")->assertOk()
        ->assertInertia(fn (Assert $page) => $page->whereNot('auth.user.email_verified_at', null));
});
