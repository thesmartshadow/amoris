<?php

use App\Actions\Admins\CreateAdmin;
use App\Actions\Admins\SignOutAdminEverywhere;
use App\Domain\Auth\AdminDeviceTrust;
use App\Domain\Auth\MfaEnrolmentCode;
use App\Enums\AdminAuditAction;
use App\Filament\Pages\Auth\EditProfile;
use App\Filament\Pages\Auth\Login;
use App\Filament\Resources\Admins\Pages\EditAdmin;
use App\Models\Admin;
use App\Models\AdminAudit;
use App\Notifications\AdminEnrolmentCodeNotice;
use Database\Factories\AdminFactory;
use Database\Seeders\PermissionSeeder;
use Filament\Actions\Testing\TestAction;
use Filament\Auth\MultiFactor\App\AppAuthentication;
use Filament\Auth\MultiFactor\Pages\SetUpRequiredMultiFactorAuthentication;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Support\Facades\Notification;
use Livewire\Features\SupportTesting\Testable;
use Livewire\Livewire;
use PragmaRX\Google2FA\Google2FA;

// P10a (owner decisions): binding an authenticator app needs a one-time code e-mailed to the
// account; "remember this device for 30 days" skips the code step (never the password) until the
// password or the app changes or an owner signs the account out everywhere; new staff need an app.

function setUpAction(): TestAction
{
    return TestAction::make('setUpAppAuthentication')->schemaComponent(true, 'content');
}

/** The secret Filament generated for the mounted set-up window. */
function mountedSecret(Testable $page): string
{
    return decrypt($page->instance()->mountedActions[0]['arguments']['encrypted'])['secret'];
}

function emailedCode(Admin $admin): string
{
    $code = null;
    Notification::assertSentTo($admin, AdminEnrolmentCodeNotice::class, function (AdminEnrolmentCodeNotice $notice) use (&$code): bool {
        $code = $notice->code;

        return true;
    });

    return (string) $code;
}

function signInWithCode(Admin $admin, bool $rememberDevice, array $cookies = []): Testable
{
    // Filament refuses an app code it accepted before (same 30 s window): a clean slate per sign-in
    Cache::flush();

    return Livewire::withCookies($cookies)->test(Login::class)
        ->fillForm(['email' => $admin->email, 'password' => 'password'])
        ->call('authenticate')
        ->fillForm(['app' => ['code' => app(Google2FA::class)->getCurrentOtp(AdminFactory::MFA_SECRET)], 'rememberDevice' => $rememberDevice], 'multiFactorChallengeForm')
        ->call('authenticate');
}

function rememberedCookie(): ?string
{
    return Cookie::queued(AdminDeviceTrust::COOKIE)?->getValue();
}

/** A fresh sign-in page with the cookie: does it ask for the code after the password? */
function asksForCode(Admin $admin, ?string $cookie, string $password = 'password'): bool
{
    auth('admin')->logout();
    Cache::flush(); // each call is a separate sign-in: Filament allows 5 a minute per address

    $login = Livewire::withCookies($cookie === null ? [] : [AdminDeviceTrust::COOKIE => $cookie])->test(Login::class)
        ->fillForm(['email' => $admin->email, 'password' => $password])
        ->call('authenticate');

    if ($login->get('userUndertakingMultiFactorAuthentication') !== null) {
        return true;
    }

    // not asked: the password must have signed this account in
    expect(auth('admin')->id())->toBe($admin->id);

    return false;
}

beforeEach(function () {
    Notification::fake();
    Cookie::flushQueuedCookies();
});

// ── enrolment needs the e-mailed code ────────────────────────────────────────

test('an attacker with the password cannot enrol: right password + app code, wrong or missing e-mail code', function () {
    $owner = Admin::factory()->owner()->withoutMultiFactor()->create();
    $this->actingAs($owner, 'admin');

    $page = Livewire::test(SetUpRequiredMultiFactorAuthentication::class)->mountAction(setUpAction());
    $secret = mountedSecret($page);
    $appCode = app(Google2FA::class)->getCurrentOtp($secret);

    // opening the window e-mailed a code to the account's own address
    expect(emailedCode($owner))->toMatch('/^\d{6}$/');

    $page->fillForm(['emailCode' => '', 'code' => $appCode, 'password' => 'password'])
        ->callMountedAction()
        ->assertHasFormErrors(['emailCode']);
    $page->fillForm(['emailCode' => '000000', 'code' => $appCode, 'password' => 'password'])
        ->callMountedAction()
        ->assertHasFormErrors(['emailCode']);

    expect($owner->refresh()->hasMultiFactor())->toBeFalse()
        ->and(AdminAudit::query()->where('admin_id', $owner->id)->where('action', AdminAuditAction::MfaEnrolmentCodeFailed)->exists())->toBeTrue();

    // and no other code path binds a secret without it
    expect(fn () => AppAuthentication::make()->saveSecret($owner, $secret))->toThrow(LogicException::class);
    expect($owner->refresh()->hasMultiFactor())->toBeFalse();
});

test('the owner enrols with the e-mailed code; the code works once', function () {
    $owner = Admin::factory()->owner()->withoutMultiFactor()->create();
    $this->actingAs($owner, 'admin');

    $page = Livewire::test(SetUpRequiredMultiFactorAuthentication::class)->mountAction(setUpAction());
    $secret = mountedSecret($page);
    $code = emailedCode($owner);

    $page->fillForm(['emailCode' => $code, 'code' => app(Google2FA::class)->getCurrentOtp($secret), 'password' => 'password'])
        ->callMountedAction()
        ->assertHasNoFormErrors();

    expect($owner->refresh()->hasMultiFactor())->toBeTrue()
        ->and(app(MfaEnrolmentCode::class)->consume($owner, $code))->toBeFalse()
        ->and(AdminAudit::query()->where('admin_id', $owner->id)->pluck('action')->all())
        ->toContain(AdminAuditAction::MfaEnrolmentCodeSent, AdminAuditAction::MfaEnabled);
});

test('a code expires after 10 minutes, belongs to one account and dies after 5 wrong tries', function () {
    $codes = app(MfaEnrolmentCode::class);
    $a = Admin::factory()->owner()->withoutMultiFactor()->create();
    $b = Admin::factory()->owner()->withoutMultiFactor()->create();

    $code = $codes->issue($a);
    expect($codes->check($b, $code))->toBeFalse()
        ->and($codes->check($a, $code))->toBeTrue();

    $this->travel(11)->minutes();
    expect($codes->check($a, $code))->toBeFalse();

    $code = $codes->issue($a);
    foreach (range(1, MfaEnrolmentCode::MAX_ATTEMPTS) as $_) {
        expect($codes->check($a, $code === '111111' ? '222222' : '111111'))->toBeFalse();
    }
    expect($codes->check($a, $code))->toBeFalse();
});

test('e-mails are limited to one a minute and five an hour; reopening keeps a valid code', function () {
    $codes = app(MfaEnrolmentCode::class);
    $owner = Admin::factory()->owner()->withoutMultiFactor()->create();

    expect($codes->send($owner))->toBe('sent')
        ->and($codes->sendUnlessValid($owner))->toBe('valid')
        ->and($codes->send($owner))->toBe('throttled');

    foreach (range(2, MfaEnrolmentCode::SENDS_PER_HOUR) as $_) {
        $this->travel(61)->seconds();
        expect($codes->send($owner))->toBe('sent');
    }
    $this->travel(61)->seconds();
    expect($codes->send($owner))->toBe('throttled');
    Notification::assertSentToTimes($owner, AdminEnrolmentCodeNotice::class, MfaEnrolmentCode::SENDS_PER_HOUR);
});

test('after a server reset the account needs a new e-mailed code to enrol again', function () {
    $owner = Admin::factory()->owner()->create(['email' => 'reset-me@amoris.test']);

    $this->artisan('amoris:admin-mfa-reset', ['email' => 'reset-me@amoris.test', '--keep-password' => true, '--force' => true])->assertSuccessful();
    expect($owner->refresh()->hasMultiFactor())->toBeFalse()
        ->and(fn () => AppAuthentication::make()->saveSecret($owner, AdminFactory::MFA_SECRET))->toThrow(LogicException::class);

    $this->actingAs($owner, 'admin');
    Livewire::test(SetUpRequiredMultiFactorAuthentication::class)->mountAction(setUpAction());
    expect(emailedCode($owner))->toMatch('/^\d{6}$/');
});

test('the console fallback prints a one-time code that enrols once', function () {
    $owner = Admin::factory()->owner()->withoutMultiFactor()->create(['email' => 'nomail@amoris.test']);
    $printed = null;

    $this->artisan('amoris:admin-mfa-enrol-code', ['email' => 'NOMAIL@amoris.test'])
        ->expectsOutputToContain('Set-up code for nomail@amoris.test')
        ->assertSuccessful();

    // the command's code replaced any earlier one: issue one more to read it back like the console would
    $codes = app(MfaEnrolmentCode::class);
    $printed = $codes->issue($owner);
    expect($codes->consume($owner, $printed))->toBeTrue()
        ->and($codes->consume($owner, $printed))->toBeFalse()
        ->and(AdminAudit::query()->where('admin_id', $owner->id)->where('action', AdminAuditAction::MfaEnrolmentCodeSent)->value('details'))->toBe(['via' => 'console']);

    $this->artisan('amoris:admin-mfa-enrol-code', ['email' => Admin::factory()->owner()->create()->email])->assertFailed();
});

test('staff without an app cannot move their own e-mail (the set-up code goes there)', function () {
    $staff = Admin::factory()->create(['email' => 'staff@amoris.test']);
    $this->actingAs($staff, 'admin');

    Livewire::test(EditProfile::class)
        ->assertFormFieldIsDisabled('email')
        ->fillForm(['email' => 'attacker@evil.test', 'name' => 'Same Staff'])
        ->call('save');

    expect($staff->refresh()->email)->toBe('staff@amoris.test');

    $enrolled = Admin::factory()->withMultiFactor()->create();
    $this->actingAs($enrolled, 'admin');
    Livewire::test(EditProfile::class)->assertFormFieldIsEnabled('email');
});

// ── remember this device ─────────────────────────────────────────────────────

test('an unticked box remembers nothing; a ticked one skips the code next time (password still asked)', function () {
    $owner = Admin::factory()->owner()->create();

    signInWithCode($owner, rememberDevice: false)->assertHasNoFormErrors();
    $this->assertAuthenticatedAs($owner, 'admin');
    expect(rememberedCookie())->toBeNull();

    auth('admin')->logout();
    signInWithCode($owner, rememberDevice: true)->assertHasNoFormErrors();
    $cookie = rememberedCookie();
    expect($cookie)->not->toBeNull()
        ->and(Cookie::queued(AdminDeviceTrust::COOKIE)->isHttpOnly())->toBeTrue()
        ->and(Cookie::queued(AdminDeviceTrust::COOKIE)->getExpiresTime())->toBeGreaterThan(now()->addDays(29)->getTimestamp());

    expect(asksForCode($owner, $cookie))->toBeFalse();
    $this->assertAuthenticatedAs($owner, 'admin');
    expect(AdminAudit::query()->where('admin_id', $owner->id)->where('action', AdminAuditAction::SignedIn)->latest('id')->value('details'))
        ->toMatchArray(['trusted_device' => true]);

    // the password is still checked on a remembered device
    auth('admin')->logout();
    Livewire::withCookies([AdminDeviceTrust::COOKIE => $cookie])->test(Login::class)
        ->fillForm(['email' => $owner->email, 'password' => 'wrong'])
        ->call('authenticate')
        ->assertHasFormErrors();
    $this->assertGuest('admin');
});

test('no cookie, another account\'s cookie, a tampered cookie and day 31 all ask for the code', function () {
    $owner = Admin::factory()->owner()->create();
    $other = Admin::factory()->owner()->create();

    signInWithCode($other, rememberDevice: true);
    $othersCookie = rememberedCookie();
    Cookie::flushQueuedCookies();
    auth('admin')->logout();
    signInWithCode($owner, rememberDevice: true);
    $cookie = (string) rememberedCookie();

    [$payload, $signature] = explode('.', $cookie);
    $forged = base64_encode((string) json_encode([...json_decode(base64_decode($payload), true), 'e' => now()->addYears(5)->getTimestamp()])).'.'.$signature;

    expect(asksForCode($owner, null))->toBeTrue()
        ->and(asksForCode($owner, $othersCookie))->toBeTrue()
        ->and(asksForCode($owner, $forged))->toBeTrue()
        ->and(asksForCode($owner, $cookie.'x'))->toBeTrue()
        ->and(asksForCode($owner, $cookie))->toBeFalse();

    $this->travel(31)->days();
    expect(asksForCode($owner, $cookie))->toBeTrue();
});

test('a password change, an authenticator change and "sign out all devices" each forget remembered devices', function (Closure $revoke) {
    $owner = Admin::factory()->owner()->create();
    $boss = Admin::factory()->owner()->create();

    signInWithCode($owner, rememberDevice: true);
    $cookie = rememberedCookie();
    expect(asksForCode($owner, $cookie))->toBeFalse();

    $this->travel(5)->seconds();
    $password = $revoke($owner->refresh(), $boss) ?? 'password';

    expect(asksForCode($owner->refresh(), $cookie, $password))->toBeTrue();
})->with([
    'password changed' => [function (Admin $owner): string {
        $owner->forceFill(['password' => 'A-New-Pass-2026-long!'])->save();

        return 'A-New-Pass-2026-long!';
    }],
    'app removed and set up again' => [function (Admin $owner) {
        $owner->saveAppAuthenticationSecret(null);
        $codes = app(MfaEnrolmentCode::class);
        $codes->consume($owner, $codes->issue($owner));
        $owner->saveAppAuthenticationSecret(AdminFactory::MFA_SECRET);
    }],
    'owner signs the account out everywhere' => [fn (Admin $owner, Admin $boss) => app(SignOutAdminEverywhere::class)($boss, $owner)],
]);

test('"sign out all devices" ends the account\'s other sessions; the owner who does it on themself stays in', function () {
    $this->seed(PermissionSeeder::class);
    $owner = Admin::factory()->owner()->create();
    $staff = Admin::factory()->create();

    $this->actingAs($staff, 'admin')->get('/admin')->assertOk(); // session stamped
    $this->travel(5)->seconds();

    $this->actingAs($owner, 'admin');
    Livewire::test(EditAdmin::class, ['record' => $staff->getRouteKey()])
        ->callAction('signOutEverywhere')
        ->assertHasNoActionErrors();
    expect(AdminAudit::query()->where('admin_id', $staff->id)->where('action', AdminAuditAction::SignedOutEverywhere)->value('actor_id'))->toBe($owner->id);

    $this->actingAs($staff->refresh(), 'admin')->get('/admin')->assertRedirect(Filament\Facades\Filament::getPanel('admin')->getLoginUrl());
    $this->assertGuest('admin');

    // own profile: "sign out my other devices" keeps the current session
    $this->actingAs($owner, 'admin')->get('/admin')->assertOk();
    $this->travel(5)->seconds();
    Livewire::test(EditProfile::class)->callAction('signOutOtherDevices');
    $this->actingAs($owner->refresh(), 'admin')->get('/admin')->assertOk();
});

test('a revocation also rotates the "remember me" token, and a session without a stamp ends once revoked', function () {
    $staff = Admin::factory()->withMultiFactor()->create();
    $token = $staff->getRememberToken();

    $staff->saveAppAuthenticationSecret(null); // app removed: no password change involved
    expect($staff->refresh()->getRememberToken())->not->toBe($token)
        ->and($staff->device_epoch)->not->toBe(0);

    // a session from before this release (no stamp) is ended once the account was revoked
    session()->forget(AdminDeviceTrust::SESSION_KEY);
    $this->actingAs($staff, 'admin')->get('/admin')->assertRedirect();
    $this->assertGuest('admin');
});

test('only an owner signs another account out everywhere', function () {
    $this->seed(PermissionSeeder::class);
    $staff = Admin::factory()->create();
    $otherStaff = Admin::factory()->create();

    expect(fn () => app(SignOutAdminEverywhere::class)($staff, $otherStaff))->toThrow(AuthorizationException::class);
    app(SignOutAdminEverywhere::class)($staff, $staff);
    expect($staff->refresh()->device_epoch)->not->toBe(0);
});

// ── new staff need an app by default ─────────────────────────────────────────

test('new staff need an authenticator app unless an owner switches it off', function () {
    $this->seed(PermissionSeeder::class);
    $owner = Admin::factory()->owner()->create();
    $create = app(CreateAdmin::class);

    $default = $create($owner, ['name' => 'A', 'email' => 'a@amoris.test', 'password' => 'A-Long-Pass-2026!']);
    $off = $create($owner, ['name' => 'B', 'email' => 'b@amoris.test', 'password' => 'A-Long-Pass-2026!'], [], mfaRequired: false);

    expect($default->mfa_required)->toBeTrue()
        ->and($off->mfa_required)->toBeFalse();

    // the form shows the switch, on, to owners
    $this->actingAs($owner, 'admin');
    Livewire::test(App\Filament\Resources\Admins\Pages\CreateAdmin::class)
        ->assertFormFieldIsVisible('mfa_required')
        ->assertSchemaStateSet(['mfa_required' => true]);
});
