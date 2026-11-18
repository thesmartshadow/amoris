<?php

use App\Http\Controllers\Auth\RegisterCustomerController;
use App\Models\User;
use App\Notifications\AccountExistsNotice;
use App\Notifications\VerifyCustomerEmail;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia as Assert;

/*
 * Registration never says whether an email already has an account (owner, P07 step 0): a new
 * and a taken email get the same answer; the existing owner is told by email instead.
 */

function register(string $email, string $locale = 'ar', string $password = 'a-good-password'): TestResponse
{
    return test()->post("/{$locale}/register", ['name' => 'زبون', 'email' => $email, 'password' => $password]);
}

test('the registration page renders in both languages', function (string $locale) {
    $this->get(route('register', ['locale' => $locale]))->assertOk();
})->with(['ar', 'en']);

test('a new and a taken email get exactly the same answer, and nobody is signed in', function () {
    Notification::fake();
    User::factory()->create(['email' => 'taken@example.com']);

    $new = register('New@Example.com');
    $newSession = collect(session()->all())->except(['_token', '_previous', '_flash', 'errors'])->keys()->sort()->values()->all();
    $this->assertGuest('web');
    $this->flushSession();

    $taken = register('taken@example.com');
    $takenSession = collect(session()->all())->except(['_token', '_previous', '_flash', 'errors'])->keys()->sort()->values()->all();
    $this->assertGuest('web');

    foreach ([$new, $taken] as $response) {
        $response->assertRedirect('/ar/register/check-email')->assertSessionHasNoErrors();
    }
    expect($newSession)->toBe($takenSession)
        ->and($new->getStatusCode())->toBe($taken->getStatusCode());
});

test('a new email becomes an unverified account with a verification email in its language', function () {
    Notification::fake();

    register('Fresh@Example.com', 'en')->assertRedirect('/en/register/check-email');

    $user = User::query()->sole();
    expect($user)->email->toBe('fresh@example.com')->locale->toBe('en')->email_verified_at->toBeNull();
    Notification::assertSentTo($user, VerifyCustomerEmail::class);
    Notification::assertNotSentTo($user, AccountExistsNotice::class);
});

test('a taken email changes nothing and its owner is told, in the account\'s language', function () {
    Notification::fake();
    $owner = User::factory()->create(['email' => 'taken@example.com', 'locale' => 'en']);
    $hash = $owner->password;

    register('Taken@Example.com', 'ar', 'attacker-password');

    expect(User::query()->count())->toBe(1)
        ->and($owner->fresh()->password)->toBe($hash)
        ->and(Hash::check('attacker-password', $owner->fresh()->password))->toBeFalse();
    Notification::assertSentTo($owner, AccountExistsNotice::class, fn ($notification, $channels, $notifiable, $locale) => $locale === 'en');
    Notification::assertNotSentTo($owner, VerifyCustomerEmail::class);
});

test('the owner is told at most once per window, however often the form is tried', function () {
    Notification::fake();
    $owner = User::factory()->create(['email' => 'taken@example.com']);

    register('taken@example.com');
    register('taken@example.com');

    Notification::assertSentToTimes($owner, AccountExistsNotice::class, 1);
});

test('the notice email reads in the owner\'s language with a sign-in link there', function () {
    $owner = User::factory()->create(['locale' => 'en', 'name' => 'Zainab']);

    // the notification sender renders in the account's locale (asserted above); do the same here
    app()->setLocale($owner->preferredLocale());
    $mail = (new AccountExistsNotice)->toMail($owner);

    expect($mail->viewData['url'])->toBe(route('login', ['locale' => 'en']))
        ->and($mail->subject)->toBe(__('mail.account_exists.subject', [], 'en'));
});

test('validation answers alike for a new and a taken email (no uniqueness message)', function () {
    User::factory()->create(['email' => 'taken@example.com']);

    register('taken@example.com', 'ar', 'short')->assertSessionHasErrors(['password'])->assertSessionDoesntHaveErrors(['email']);
    register('new@example.com', 'ar', 'short')->assertSessionHasErrors(['password'])->assertSessionDoesntHaveErrors(['email']);
    expect(session('errors')->first('password'))->toMatch('/\p{Arabic}/u');
});

test('the check-email page names the address and the sign-in form is prefilled with it', function () {
    Notification::fake();
    register('fresh@example.com');

    $this->get('/ar/register/check-email')->assertInertia(fn (Assert $page) => $page
        ->component('store/auth/register-sent')->where('email', 'fresh@example.com'));
    $this->get('/ar/login')->assertInertia(fn (Assert $page) => $page->where('email', 'fresh@example.com'));
});

test('the new account signs in with its password and returns to the page that asked for it', function () {
    Notification::fake();
    $this->withSession(['url.intended' => url('/ar/products/oud')]);
    register('fresh@example.com');

    $this->post('/ar/login', ['email' => 'fresh@example.com', 'password' => 'a-good-password'])
        ->assertRedirect('/ar/products/oud');
    $this->assertAuthenticated('web');
    expect(session(RegisterCustomerController::PREFILL_KEY))->toBeNull();
});

test('changing the profile email to a taken one still says so (signed in, rate limited)', function () {
    User::factory()->create(['email' => 'taken@example.com']);
    $user = User::factory()->create();

    $this->actingAs($user)->put('/ar/account/profile', ['name' => 'زبون', 'email' => 'taken@example.com', 'current_password' => 'password'])
        ->assertSessionHasErrors(['email' => 'لهذا البريد حساب من قبل. سجّل الدخول أو استعد كلمة المرور.']);
});
