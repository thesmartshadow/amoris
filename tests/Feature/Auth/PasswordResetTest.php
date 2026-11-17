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

test('known, unknown and throttled emails get the same neutral answer (no account enumeration)', function () {
    Notification::fake();
    config(['auth.passwords.users.throttle' => 300]);
    $user = User::factory()->create(['email' => 'known@example.com']);
    $neutral = __('passwords.sent');

    $known = $this->from('/ar/forgot-password')->post(route('password.email', ['locale' => 'ar']), ['email' => 'known@example.com']);
    $unknown = $this->from('/ar/forgot-password')->post(route('password.email', ['locale' => 'ar']), ['email' => 'nobody@example.com']);

    foreach ([$known, $unknown] as $response) {
        $response->assertRedirect('/ar/forgot-password')->assertSessionHasNoErrors()->assertSessionHas('status', $neutral);
    }

    // past the route limit but inside the broker's per-account throttle: still the same answer
    $this->travel(61)->seconds();
    $this->from('/ar/forgot-password')->post(route('password.email', ['locale' => 'ar']), ['email' => 'known@example.com'])
        ->assertSessionHasNoErrors()->assertSessionHas('status', $neutral);

    Notification::assertSentToTimes($user, ResetCustomerPassword::class, 1);
    expect($neutral)->toMatch('/\p{Arabic}/u');
});

test('the reset form answers a known and an unknown email with the same words', function (string $locale) {
    User::factory()->create(['email' => 'known@example.com']);

    $same = trans('passwords.token', [], $locale);

    $this->post("/{$locale}/reset-password", ['token' => 'fake', 'email' => 'known@example.com', 'password' => 'whatever-123'])
        ->assertSessionHasErrors(['email' => $same]);
    $this->post("/{$locale}/reset-password", ['token' => 'fake', 'email' => 'nobody@example.com', 'password' => 'whatever-123'])
        ->assertSessionHasErrors(['email' => $same]);
})->with(['ar', 'en']);
