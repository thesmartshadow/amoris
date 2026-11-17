<?php

use App\Models\User;
use App\Notifications\ResetCustomerPassword;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;

test('the forgot-password page renders', function () {
    $this->get(route('password.request', ['locale' => 'ar']))->assertOk();
});

test('a reset link is emailed and its page renders', function () {
    Notification::fake();
    $user = User::factory()->create();

    $this->post(route('password.email', ['locale' => 'ar']), ['email' => $user->email])->assertSessionHasNoErrors();

    Notification::assertSentTo($user, ResetCustomerPassword::class, function (ResetCustomerPassword $notification) {
        $this->get(route('password.reset', ['locale' => 'ar', 'token' => $notification->token]))->assertOk();

        return true;
    });
});

test('the password is reset with a valid token, without a confirmation field', function () {
    Notification::fake();
    $user = User::factory()->create();

    $this->post(route('password.email', ['locale' => 'en']), ['email' => $user->email]);

    Notification::assertSentTo($user, ResetCustomerPassword::class, function (ResetCustomerPassword $notification) use ($user) {
        $this->post(route('password.update', ['locale' => 'en']), [
            'token' => $notification->token,
            'email' => $user->email,
            'password' => 'a-new-password',
        ])->assertSessionHasNoErrors()->assertRedirect(route('login', ['locale' => 'en']));

        return true;
    });

    expect(Hash::check('a-new-password', $user->fresh()->password))->toBeTrue();
});

test('an invalid token does not reset the password', function () {
    $user = User::factory()->create();

    $this->post(route('password.update', ['locale' => 'en']), [
        'token' => 'invalid-token',
        'email' => $user->email,
        'password' => 'newpassword123',
    ])->assertSessionHasErrors('email');
});
