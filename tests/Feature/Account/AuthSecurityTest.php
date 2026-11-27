<?php

use App\Domain\Auth\AccountSignInLimit;
use App\Http\Middleware\HandleInertiaRequests;
use App\Models\User;
use App\Notifications\AccountExistsNotice;
use App\Notifications\EmailChangedNotice;
use App\Notifications\NewOrderEmail;
use App\Notifications\OrderConfirmationEmail;
use App\Notifications\ResetCustomerPassword;
use App\Notifications\VerifyCustomerEmail;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\RateLimiter;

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

// P10a-QA D-1: the limiter runs before SetLocale (Laravel's middleware priority), so the
// refusal was written in the default language — Arabic on the English register page
test('a rate-limited English form says so in English', function (string $path, array $fields, int $tries) {
    foreach (range(1, $tries) as $i) {
        $this->post($path, $fields);
    }
    // a new request starts in the store's default language, Arabic (the test's one app instance
    // kept the last request's — App::setLocale also rewrites config('app.locale'))
    app()->setLocale('ar');

    $this->from($path)->withHeaders(['X-Inertia' => 'true'])
        ->post($path, $fields)
        ->assertRedirect($path)
        ->assertSessionHasErrors('email');

    expect(session('errors')->first('email'))->not->toMatch('/\p{Arabic}/u')->toContain('Too many');
})->with([
    'register' => ['/en/register', ['name' => 'x', 'email' => 'shopper@example.com', 'password' => 'short'], 3],
    'sign in' => ['/en/login', ['email' => 'shopper@example.com', 'password' => 'wrong'], 5],
]);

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

test('P09: failed sign-ins are capped per account across addresses; a success clears the count', function () {
    $user = User::factory()->create(['email' => 'target@example.com']);

    // 20 wrong passwords from 20 different addresses (each under its own per-address limit)
    foreach (range(1, 20) as $i) {
        $this->withServerVariables(['REMOTE_ADDR' => "198.51.100.{$i}"])
            ->post('/ar/login', ['email' => 'Target@example.com', 'password' => 'wrong'])
            ->assertSessionHasErrors('email');
    }

    // a 21st address with the right password is refused before the password is checked
    $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.7'])
        ->post('/ar/login', ['email' => 'target@example.com', 'password' => 'password'])
        ->assertTooManyRequests();
    $this->assertGuest('web');

    // other accounts are not affected
    $other = User::factory()->create();
    $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.7'])
        ->post('/ar/login', ['email' => $other->email, 'password' => 'password']);
    $this->assertAuthenticatedAs($other, 'web');
});

test('P09: a successful sign-in resets the account count', function () {
    $user = User::factory()->create();
    $limit = app(AccountSignInLimit::class);

    foreach (range(1, 5) as $i) {
        $limit->hit('web', $user->email);
    }
    $this->post('/ar/login', ['email' => $user->email, 'password' => 'password']);
    $this->assertAuthenticatedAs($user, 'web');

    expect(RateLimiter::attempts('signin-account:web:'.sha1($user->email)))->toBe(0);
});

test('P09: the search results page is limited per visitor (cookieless clients by address)', function () {
    foreach (range(1, 60) as $i) {
        $this->get('/ar/search?q=rose'.$i)->assertOk();
    }

    $this->get('/ar/search?q=rose')->assertTooManyRequests();
    $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.50'])->get('/ar/search?q=rose')->assertOk();
});

test('P09: signed-in pages keep their history encrypted and signing out drops the key', function () {
    $user = User::factory()->create();
    $inertia = ['X-Inertia' => 'true', 'X-Inertia-Version' => (string) app(HandleInertiaRequests::class)->version(request())];

    // (a public page in a fresh request is not encrypted; the factory is shared within one test)
    expect($this->get('/ar/products', $inertia)->json('encryptHistory'))->toBeFalsy();
    $this->actingAs($user, 'web')->get('/ar/account', $inertia)->assertJsonPath('encryptHistory', true);

    $this->post('/ar/logout')->assertRedirect();
    $this->get('/ar', $inertia)->assertJsonPath('clearHistory', true);
});

test('P09: queued customer mails are encrypted on the queue', function (string $class) {
    expect(in_array(ShouldBeEncrypted::class, class_implements($class), true))->toBeTrue();
})->with([
    EmailChangedNotice::class,
    AccountExistsNotice::class,
    VerifyCustomerEmail::class,
    OrderConfirmationEmail::class,
    NewOrderEmail::class,
    ResetCustomerPassword::class,
]);

test('P09: failed jobs and expired reset tokens are pruned on schedule', function () {
    $commands = collect(app(Schedule::class)->events())->map(fn ($e) => (string) $e->command)->join("\n");

    expect($commands)->toContain('queue:prune-failed', 'auth:clear-resets');
});

test('P09: one address is refused for an account after its own budget, cannot lock the account alone; a reset unlocks', function () {
    $user = User::factory()->create(['email' => 'victim@example.com']);
    $limit = app(AccountSignInLimit::class);

    // one address keeps failing: refused for this account after 10, the account stays open elsewhere
    foreach (range(1, 10) as $i) {
        $limit->hit('web', 'victim@example.com', '198.51.100.1');
    }
    expect($limit->tooMany('web', 'victim@example.com', '198.51.100.1'))->toBeTrue()
        ->and($limit->tooMany('web', 'victim@example.com', '198.51.100.99'))->toBeFalse();

    // only its first 3 counted account-wide: 6 more addresses × 3 reach the cap of 20 (3 + 18 = 21)
    foreach (range(2, 7) as $i) {
        foreach (range(1, 3) as $n) {
            $limit->hit('web', 'victim@example.com', "198.51.100.{$i}");
        }
    }
    expect($limit->tooMany('web', 'victim@example.com', '198.51.100.99'))->toBeTrue();

    event(new PasswordReset($user));
    expect($limit->tooMany('web', 'victim@example.com', '198.51.100.99'))->toBeFalse();
});

test('re-audit R5: an invented session cookie does not buy a fresh per-visitor budget', function () {
    foreach (range(1, 60) as $i) {
        $this->withUnencryptedCookie(config('session.cookie'), "junk{$i}")->get('/ar/search?q=oud')->assertOk();
    }

    $this->withUnencryptedCookie(config('session.cookie'), 'junk61')->get('/ar/search?q=oud')->assertTooManyRequests();
});

test('re-audit R10: a refused form goes back only to this site, never to a foreign Referer', function () {
    foreach (range(1, 3) as $i) {
        $this->post('/ar/register', ['name' => 'x', 'email' => "r{$i}", 'password' => 'short']);
    }

    $this->withHeaders(['X-Inertia' => 'true', 'Referer' => 'https://evil.example/phish'])
        ->post('/ar/register', ['name' => 'x', 'email' => 'r4', 'password' => 'short'])
        ->assertRedirect('/ar');
});

test('P10a-fixes: the LAN-preview profile serves signed-in pages unencrypted (plain http has no crypto.subtle)', function () {
    config(['amoris.security.lan_preview' => true]);
    $user = User::factory()->create();
    $inertia = ['X-Inertia' => 'true', 'X-Inertia-Version' => (string) app(HandleInertiaRequests::class)->version(request())];

    $this->actingAs($user, 'web')->get('/ar/account', $inertia)->assertOk()->assertJsonMissingPath('encryptHistory');
    $this->get('/ar/wishlist', $inertia)->assertOk()->assertJsonMissingPath('encryptHistory');
});
