<?php

use App\Actions\Admins\SetAdminMfaRequirement;
use App\Domain\Auth\AccountSignInLimit;
use App\Domain\Auth\MfaEnrolmentCode;
use App\Enums\AdminAuditAction;
use App\Filament\Pages\Auth\EditProfile;
use App\Filament\Pages\Auth\Login;
use App\Http\Middleware\RequireAdminMultiFactor;
use App\Models\Admin;
use App\Models\AdminAudit;
use App\Models\Order;
use App\Notifications\AdminSecurityNotice;
use Database\Factories\AdminFactory;
use Database\Seeders\PermissionSeeder;
use Filament\Auth\MultiFactor\App\AppAuthentication;
use Filament\Facades\Filament;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\Events\Failed;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Livewire\Livewire;
use PragmaRX\Google2FA\Google2FA;

// P09: owners must use an authenticator app (TOTP + recovery codes); staff only when an owner
// requires it. Sign-in asks for the code; the panel pages, Livewire updates and the order print
// route send an un-enrolled account that needs it to the set-up page.

function totp(string $secret = AdminFactory::MFA_SECRET): string
{
    return app(Google2FA::class)->getCurrentOtp($secret);
}

/** P10a: a secret is bound only after the e-mailed enrolment code was used up in this request. */
function proveEnrolment(Admin $admin): void
{
    $codes = app(MfaEnrolmentCode::class);
    expect($codes->consume($admin, $codes->issue($admin)))->toBeTrue();
}

test('an owner without an authenticator app is sent to set one up, on every panel page and the print route', function () {
    $owner = Admin::factory()->owner()->withoutMultiFactor()->create();
    $order = Order::factory()->create();
    $setUp = Filament::getPanel('admin')->route('auth.multi-factor-authentication.set-up-required');

    $this->actingAs($owner, 'admin')->get('/admin')->assertRedirect($setUp);
    $this->actingAs($owner, 'admin')->get('/admin/orders')->assertRedirect($setUp);
    $this->actingAs($owner, 'admin')->get('/admin/settings/audit')->assertRedirect($setUp);
    $this->actingAs($owner, 'admin')->get("/admin/orders/{$order->id}/print")->assertRedirect($setUp);
    $this->actingAs($owner, 'admin')->get($setUp)->assertOk();
});

test('an owner with an authenticator app uses the panel', function () {
    $owner = Admin::factory()->owner()->create();

    $this->actingAs($owner, 'admin')->get('/admin')->assertOk();
});

test('staff need an app only when an owner requires it', function () {
    $staff = Admin::factory()->create();
    $setUp = Filament::getPanel('admin')->route('auth.multi-factor-authentication.set-up-required');

    $this->actingAs($staff, 'admin')->get('/admin')->assertOk();

    $staff->forceFill(['mfa_required' => true])->save();
    $this->actingAs($staff->refresh(), 'admin')->get('/admin')->assertRedirect($setUp);

    $staff->forceFill(['app_authentication_secret' => AdminFactory::MFA_SECRET])->save();
    $this->actingAs($staff->refresh(), 'admin')->get('/admin')->assertOk();
});

test('Livewire updates re-check the requirement (persistent middleware)', function () {
    expect(Livewire::getPersistentMiddleware())->toContain(RequireAdminMultiFactor::class);
});

test('sign-in asks an enrolled account for the code and refuses a wrong one', function () {
    $owner = Admin::factory()->owner()->create();

    $login = Livewire::test(Login::class)
        ->fillForm(['email' => $owner->email, 'password' => 'password'])
        ->call('authenticate');

    // the password alone does not sign in
    $this->assertGuest('admin');
    expect($login->get('userUndertakingMultiFactorAuthentication'))->not->toBeNull();

    $login->fillForm(['app' => ['code' => '000000']], 'multiFactorChallengeForm')
        ->call('authenticate')
        ->assertHasFormErrors();
    $this->assertGuest('admin');

    $login->fillForm(['app' => ['code' => totp()]], 'multiFactorChallengeForm')
        ->call('authenticate')
        ->assertHasNoFormErrors();
    $this->assertAuthenticatedAs($owner, 'admin');
});

test('a recovery code signs in once and the use is in the audit trail', function () {
    $owner = Admin::factory()->owner()->create();
    $owner->saveAppAuthenticationRecoveryCodes([Hash::make('recovery-one'), Hash::make('recovery-two')]);

    $sign = fn () => Livewire::test(Login::class)
        ->fillForm(['email' => $owner->email, 'password' => 'password'])
        ->call('authenticate')
        ->fillForm(['app' => ['useRecoveryCode' => true, 'recoveryCode' => 'recovery-one']], 'multiFactorChallengeForm')
        ->call('authenticate');

    $sign()->assertHasNoFormErrors();
    $this->assertAuthenticatedAs($owner, 'admin');
    expect($owner->refresh()->app_authentication_recovery_codes)->toHaveCount(1)
        ->and(AdminAudit::query()->where('admin_id', $owner->id)->where('action', AdminAuditAction::MfaRecoveryCodeUsed)->exists())->toBeTrue();

    auth('admin')->logout();
    $sign()->assertHasFormErrors();
    $this->assertGuest('admin');
});

test('the secret and recovery codes are stored encrypted and hidden from serialisation', function () {
    $owner = Admin::factory()->owner()->create();
    $raw = DB::table('admins')->where('id', $owner->id)->value('app_authentication_secret');

    expect($raw)->not->toBe(AdminFactory::MFA_SECRET)
        ->and(decrypt($raw, false))->toBe(AdminFactory::MFA_SECRET)
        ->and($owner->toArray())->not->toHaveKeys(['app_authentication_secret', 'app_authentication_recovery_codes']);
});

test('set-up and removal through Filament write the audit trail', function () {
    $staff = Admin::factory()->create();
    $this->actingAs($staff, 'admin');

    $app = AppAuthentication::make();
    proveEnrolment($staff);
    $app->saveSecret($staff, AdminFactory::MFA_SECRET);
    $app->saveRecoveryCodes($staff, ['a', 'b']);
    $app->saveRecoveryCodes($staff, ['c', 'd']);
    $app->saveSecret($staff, null);

    expect(AdminAudit::query()->where('admin_id', $staff->id)->orderBy('id')->pluck('action')->all())->toBe([
        AdminAuditAction::MfaEnabled,
        AdminAuditAction::MfaRecoveryCodesRegenerated,
        AdminAuditAction::MfaDisabled,
    ]);
});

test('only an owner sets the requirement, for staff accounts only', function () {
    $this->seed(PermissionSeeder::class);
    $owner = Admin::factory()->owner()->create();
    $otherOwner = Admin::factory()->owner()->create();
    $staff = Admin::factory()->create();
    $manager = Admin::factory()->create();
    $manager->givePermissionTo('admins.manage');

    app(SetAdminMfaRequirement::class)($owner, $staff, true);
    expect($staff->refresh()->mfa_required)->toBeTrue()
        ->and(AdminAudit::query()->where('admin_id', $staff->id)->value('action'))->toBe(AdminAuditAction::MfaRequirementChanged);

    expect(fn () => app(SetAdminMfaRequirement::class)($manager, $staff, false))->toThrow(AuthorizationException::class);
    expect(fn () => app(SetAdminMfaRequirement::class)($owner, $otherOwner, false))->toThrow(AuthorizationException::class);
    expect($staff->refresh()->mfa_required)->toBeTrue();
});

test('the server command resets a lost authenticator and logs it', function () {
    $owner = Admin::factory()->owner()->create(['email' => 'boss@amoris.test']);
    $owner->saveAppAuthenticationRecoveryCodes([Hash::make('x')]);

    $this->artisan('amoris:admin-mfa-reset', ['email' => 'BOSS@amoris.test', '--keep-password' => true, '--force' => true])->assertSuccessful();

    $owner->refresh();
    expect($owner->hasMultiFactor())->toBeFalse()
        ->and($owner->app_authentication_recovery_codes)->toBeNull()
        ->and(AdminAudit::query()->where('admin_id', $owner->id)->where('action', AdminAuditAction::MfaReset)->whereNull('actor_id')->exists())->toBeTrue();

    $this->artisan('amoris:admin-mfa-reset', ['email' => 'nobody@amoris.test', '--keep-password' => true, '--force' => true])->assertFailed();
});

test('the account change log is for owners only', function () {
    $this->seed(PermissionSeeder::class);
    $owner = Admin::factory()->owner()->create();
    $manager = Admin::factory()->create();
    $manager->givePermissionTo('admins.manage');

    $this->actingAs($owner, 'admin')->get('/admin/admins/audit')->assertOk();
    $this->actingAs($manager, 'admin')->get('/admin/admins/audit')->assertForbidden();
});

test('owners get an e-mail when an account\'s authenticator protection changes (set up, removed)', function () {
    Notification::fake();
    $owner = Admin::factory()->owner()->create();
    $inactiveOwner = Admin::factory()->owner()->inactive()->create();
    $staff = Admin::factory()->create();
    $this->actingAs($staff, 'admin');

    $app = AppAuthentication::make();
    // re-audit R7: a new app is reported too (a stranger with the password could enrol first)
    proveEnrolment($staff);
    $app->saveSecret($staff, AdminFactory::MFA_SECRET);
    Notification::assertSentTo($owner, AdminSecurityNotice::class, fn (AdminSecurityNotice $notice): bool => $notice->action === AdminAuditAction::MfaEnabled);

    $app->saveSecret($staff, null);
    Notification::assertSentTo($owner, AdminSecurityNotice::class, fn (AdminSecurityNotice $notice): bool => $notice->action === AdminAuditAction::MfaDisabled && $notice->accountEmail === $staff->email);
    Notification::assertNotSentTo($inactiveOwner, AdminSecurityNotice::class);
});

test('the reset command sets a new password by default (re-audit R7)', function () {
    $owner = Admin::factory()->owner()->create(['email' => 'boss2@amoris.test']);

    $this->artisan('amoris:admin-mfa-reset', ['email' => 'boss2@amoris.test', '--force' => true])
        ->expectsQuestion('New password for this account', 'short')
        ->assertFailed();
    expect($owner->refresh()->hasMultiFactor())->toBeTrue();

    $this->artisan('amoris:admin-mfa-reset', ['email' => 'boss2@amoris.test', '--force' => true])
        ->expectsQuestion('New password for this account', 'A-Much-Longer-Pass-2026!')
        ->assertSuccessful();
    expect(Hash::check('A-Much-Longer-Pass-2026!', $owner->refresh()->password))->toBeTrue()
        ->and($owner->hasMultiFactor())->toBeFalse();
});

test('the panel accepts only the current code (±30 s), and remember-me lasts 7 days', function () {
    $app = Filament::getPanel('admin')->getMultiFactorAuthenticationProviders()['app'];

    expect($app->getCodeWindow())->toBe(1)
        ->and(config('auth.guards.admin.remember'))->toBe(10080);
});

test('admin sign-ins, wrong passwords and own-profile changes are in the account log', function () {
    $owner = Admin::factory()->owner()->create();

    Livewire::test(Login::class)->fillForm(['email' => $owner->email, 'password' => 'wrong'])->call('authenticate');
    Livewire::test(Login::class)->fillForm(['email' => 'nobody@amoris.test', 'password' => 'wrong'])->call('authenticate');
    Livewire::test(Login::class)
        ->fillForm(['email' => $owner->email, 'password' => 'password'])
        ->call('authenticate')
        ->fillForm(['app' => ['code' => totp()]], 'multiFactorChallengeForm')
        ->call('authenticate');

    Livewire::test(EditProfile::class)
        ->fillForm(['name' => 'Renamed Owner'])
        ->call('save')
        ->assertHasNoFormErrors();

    expect(AdminAudit::query()->orderBy('id')->get()->map(fn (AdminAudit $a): array => [$a->action, $a->admin_id])->all())->toEqual([
        [AdminAuditAction::SignInFailed, $owner->id],
        [AdminAuditAction::SignedIn, $owner->id],
        [AdminAuditAction::ProfileUpdated, $owner->id],
    ]);
});

test('re-audit R1: wrong authenticator codes are counted, audited, refused after 10 an hour, owners e-mailed at 5', function () {
    Notification::fake();
    $owner = Admin::factory()->owner()->create();
    $staff = Admin::factory()->withMultiFactor()->create();
    $limit = app(AccountSignInLimit::class);

    $challenge = fn () => Livewire::test(Login::class)
        ->fillForm(['email' => $staff->email, 'password' => 'password'])
        ->call('authenticate');

    // (each sign-in here is two calls; Filament allows 5 a minute per address, so the counter is
    // also advanced directly)
    // a wrong code through the panel: counted and audited, no e-mail yet
    $challenge()->fillForm(['app' => ['code' => '000000']], 'multiFactorChallengeForm')->call('authenticate')->assertHasFormErrors();
    expect(AdminAudit::query()->where('admin_id', $staff->id)->where('action', AdminAuditAction::MfaChallengeFailed)->count())->toBe(1);
    Notification::assertNotSentTo($owner, AdminSecurityNotice::class);

    // the 5th failure e-mails the owners
    foreach (range(2, 4) as $i) {
        $limit->codeFailed($staff->id);
    }
    $challenge()->fillForm(['app' => ['code' => '222222']], 'multiFactorChallengeForm')->call('authenticate')->assertHasFormErrors();
    Notification::assertSentTo($owner, AdminSecurityNotice::class, fn (AdminSecurityNotice $n): bool => $n->action === AdminAuditAction::MfaChallengeFailed);

    // after 10 the code step is refused, even with the right code
    foreach (range(6, 10) as $i) {
        $limit->codeFailed($staff->id);
    }
    $challenge()->fillForm(['app' => ['code' => totp()]], 'multiFactorChallengeForm')->call('authenticate')->assertNotified();
    $this->assertGuest('admin');
});

test('re-audit R2: an admin with an authenticator app is not locked out at the password step by strangers', function () {
    $owner = Admin::factory()->owner()->create();
    $limit = app(AccountSignInLimit::class);
    foreach (range(1, 12) as $i) {
        $limit->hit('admin', $owner->email);
    }

    // the account-wide budget is spent, yet the password step passes to the code step
    $login = Livewire::test(Login::class)->fillForm(['email' => $owner->email, 'password' => 'password'])->call('authenticate');
    expect($login->get('userUndertakingMultiFactorAuthentication'))->not->toBeNull();

    // IPv6: one budget per /64
    expect(AccountSignInLimit::network('2001:db8:1:2:aaaa::1'))->toBe(AccountSignInLimit::network('2001:db8:1:2:bbbb::9'))
        ->not->toBe(AccountSignInLimit::network('2001:db8:1:3::1'))
        ->and(AccountSignInLimit::network('203.0.113.5'))->toBe('203.0.113.5');
});

test('re-audit R6: using the last recovery code is audited too', function () {
    $owner = Admin::factory()->owner()->create();
    $owner->saveAppAuthenticationRecoveryCodes([Hash::make('only-one')]);
    AdminAudit::query()->delete();

    $owner->saveAppAuthenticationRecoveryCodes([]);

    expect(AdminAudit::query()->where('admin_id', $owner->id)->value('action'))->toBe(AdminAuditAction::MfaRecoveryCodeUsed);
});

test('re-audit R2 trade-off: the owners are told when an admin account collects 10 wrong passwords', function () {
    Notification::fake();
    $owner = Admin::factory()->owner()->create();
    $target = Admin::factory()->owner()->create();

    // wrong passwords from many addresses (each address counts at most 3 toward the account)
    foreach (range(1, 4) as $n) {
        foreach (range(1, 3) as $i) {
            request()->server->set('REMOTE_ADDR', "198.51.100.{$n}");
            event(new Failed('admin', $target, ['email' => $target->email, 'password' => 'x']));
        }
    }

    expect(AdminAudit::query()->where('admin_id', $target->id)->where('action', AdminAuditAction::SignInFailuresCapped)->count())->toBe(1);
    Notification::assertSentTo($owner, AdminSecurityNotice::class, fn (AdminSecurityNotice $n): bool => $n->action === AdminAuditAction::SignInFailuresCapped && $n->accountEmail === $target->email);

    // more failures in the same hour: no second e-mail
    request()->server->set('REMOTE_ADDR', '198.51.100.9');
    event(new Failed('admin', $target, ['email' => $target->email, 'password' => 'x']));
    expect(AdminAudit::query()->where('admin_id', $target->id)->where('action', AdminAuditAction::SignInFailuresCapped)->count())->toBe(1);
});

test('re-audit N1: case variants of the email (no user found) still reach the owners\' alert', function () {
    Notification::fake();
    $owner = Admin::factory()->owner()->create();
    $target = Admin::factory()->owner()->create(['email' => 'boss3@amoris.test']);

    foreach (range(1, 4) as $n) {
        foreach (range(1, 3) as $i) {
            request()->server->set('REMOTE_ADDR', "198.51.100.{$n}");
            event(new Failed('admin', null, ['email' => 'BOSS3@amoris.test', 'password' => 'x']));
        }
    }

    Notification::assertSentTo($owner, AdminSecurityNotice::class, fn (AdminSecurityNotice $n): bool => $n->action === AdminAuditAction::SignInFailuresCapped && $n->accountEmail === $target->email);
});

test('re-audit follow-up: a pending code step does not lift the password limits for another email', function () {
    $staff = Admin::factory()->withMultiFactor()->create();
    $victim = Admin::factory()->create();
    $limit = app(AccountSignInLimit::class);

    $login = Livewire::test(Login::class)
        ->fillForm(['email' => $staff->email, 'password' => 'password'])
        ->call('authenticate');
    expect($login->get('userUndertakingMultiFactorAuthentication'))->not->toBeNull();

    // the victim's per-address budget is spent from this address
    foreach (range(1, 5) as $i) {
        $limit->hit('admin', $victim->email, '127.0.0.1');
    }

    $login->fillForm(['email' => $victim->email, 'password' => 'password'])->call('authenticate')->assertNotified();
    $this->assertGuest('admin');
});
