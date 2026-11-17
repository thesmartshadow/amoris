<?php

use App\Models\User;
use Illuminate\Auth\Events\Verified;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\URL;

function verificationUrl(User $user, int|string|null $id = null, ?string $email = null): string
{
    return URL::temporarySignedRoute('verification.verify', now()->addMinutes(60), [
        'locale' => 'ar',
        'id' => $id ?? $user->id,
        'hash' => sha1($email ?? $user->email),
    ]);
}

test('the verification page renders', function () {
    $user = User::factory()->unverified()->create();

    $this->actingAs($user)->get(route('verification.notice', ['locale' => 'ar']))->assertOk();
});

// Verification exists but is not enforced on the account (accounts.require_verified_email gates checkout, P07).
test('unverified customers can use their account', function () {
    $user = User::factory()->unverified()->create();

    $this->actingAs($user)->get(route('store.account', ['locale' => 'ar']))->assertOk();
    $this->actingAs($user)->get(route('store.account.profile', ['locale' => 'ar']))->assertOk();
});

test('the email is verified through the signed link', function () {
    $user = User::factory()->unverified()->create();
    Event::fake();

    $this->actingAs($user)->get(verificationUrl($user))
        ->assertRedirect(route('store.account', ['locale' => 'ar']));

    Event::assertDispatched(Verified::class);
    expect($user->fresh()->hasVerifiedEmail())->toBeTrue();
});

test('a wrong hash or another id does not verify', function () {
    $user = User::factory()->unverified()->create();
    Event::fake();

    $this->actingAs($user)->get(verificationUrl($user, email: 'wrong-email'));
    $this->actingAs($user)->get(verificationUrl($user, id: 123));

    Event::assertNotDispatched(Verified::class);
    expect($user->fresh()->hasVerifiedEmail())->toBeFalse();
});

test('a verified customer visiting the prompt goes to the account', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->get(route('verification.notice', ['locale' => 'ar']))
        ->assertRedirect(route('store.account', ['locale' => 'ar']));
});
