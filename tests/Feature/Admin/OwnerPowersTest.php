<?php

use App\Actions\Admins\ChangeAdminRole;
use App\Actions\Admins\CreateAdmin;
use App\Actions\Admins\DeleteAdmin;
use App\Actions\Admins\UpdateAdmin;
use App\Domain\Auth\ActiveOwnerGuard;
use App\Domain\Auth\AdminPermission;
use App\Domain\Auth\Exceptions\LastActiveOwner;
use App\Enums\AdminRole;
use App\Filament\Pages\Auth\EditProfile;
use App\Models\Admin;
use Database\Seeders\PermissionSeeder;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Hash;
use Livewire\Livewire;

/**
 * Ali (P03 step 0): the owner edits their own name/email/password, never deletes, deactivates or
 * demotes their own account, and the store always keeps at least one active owner.
 */
beforeEach(function () {
    $this->seed(PermissionSeeder::class);
});

test('an owner edits their own name, email and password on the profile page', function () {
    $owner = owner();
    $this->actingAs($owner, 'admin');

    Livewire::test(EditProfile::class)
        ->fillForm([
            'name' => 'New Name',
            'email' => 'owner@amoris.test',
            'password' => 'a-Long-new-passw0rd',
            'passwordConfirmation' => 'a-Long-new-passw0rd',
            'currentPassword' => 'password',
        ])
        ->call('save')
        ->assertHasNoFormErrors();

    $owner->refresh();
    expect($owner->name)->toBe('New Name')
        ->and($owner->email)->toBe('owner@amoris.test')
        ->and(Hash::check('a-Long-new-passw0rd', $owner->password))->toBeTrue()
        ->and($owner->role)->toBe(AdminRole::Owner)
        ->and($owner->is_active)->toBeTrue();
});

test('changing email or password on the profile page needs the current password', function () {
    $this->actingAs(owner(), 'admin');

    Livewire::test(EditProfile::class)
        ->fillForm(['email' => 'other@amoris.test', 'currentPassword' => 'wrong'])
        ->call('save')
        ->assertHasFormErrors(['currentPassword']);
});

test('the profile page cannot change role or activity even when they are posted', function () {
    $owner = owner();
    $this->actingAs($owner, 'admin');

    Livewire::test(EditProfile::class)
        ->set('data.is_active', false)
        ->set('data.role', 'staff')
        ->call('save');

    $owner->refresh();
    expect($owner->role)->toBe(AdminRole::Owner)->and($owner->is_active)->toBeTrue();
});

test('an owner cannot deactivate, demote or delete their own account', function (Closure $change) {
    $owner = owner();
    owner(); // another active owner exists: the refusal is the self rule, not the last-owner rule

    expect(fn () => $change($owner))->toThrow(AuthorizationException::class);

    $owner->refresh();
    expect($owner->exists)->toBeTrue()->and($owner->role)->toBe(AdminRole::Owner)->and($owner->is_active)->toBeTrue();
})->with([
    'deactivate' => fn (Admin $owner) => app(UpdateAdmin::class)($owner, $owner, ['is_active' => false]),
    'demote' => fn (Admin $owner) => app(ChangeAdminRole::class)($owner, $owner, AdminRole::Staff),
    'delete' => fn (Admin $owner) => app(DeleteAdmin::class)($owner, $owner),
]);

test('an owner can deactivate or demote another owner while one active owner remains', function () {
    $first = owner();
    $second = owner();

    app(ChangeAdminRole::class)($first, $second, AdminRole::Staff);

    expect($second->refresh()->role)->toBe(AdminRole::Staff)
        ->and($second->hasRole(AdminPermission::STAFF_ROLE))->toBeTrue();

    app(ChangeAdminRole::class)($first, $second, AdminRole::Owner);
    app(UpdateAdmin::class)($first, $second, ['is_active' => false]);

    expect($second->refresh()->is_active)->toBeFalse();
});

test('the guard refuses to remove the last active owner', function () {
    $owner = owner();

    expect(fn () => app(ActiveOwnerGuard::class)->guard($owner, true, fn () => $owner->forceFill(['role' => AdminRole::Staff])->save()))
        ->toThrow(LastActiveOwner::class);

    expect($owner->refresh()->role)->toBe(AdminRole::Owner);
});

test('an inactive owner does not count as the remaining active owner', function () {
    $acting = owner();
    $other = owner();
    $other->forceFill(['is_active' => false])->save();

    // $acting is now the only active owner; the guard protects them even when another path asks.
    expect(fn () => app(ActiveOwnerGuard::class)->ensureAnotherActiveOwner($acting))->toThrow(LastActiveOwner::class);
});

test('the database refuses to remove the last active owner on paths that skip the Actions', function (Closure $change) {
    $owner = owner();

    expect(fn () => $change($owner))->toThrow(QueryException::class, 'at least one active owner');
})->with([
    'deactivate' => fn (Admin $owner) => Admin::query()->whereKey($owner->id)->update(['is_active' => false]),
    'demote' => fn (Admin $owner) => Admin::query()->whereKey($owner->id)->update(['role' => 'staff']),
    'delete' => fn (Admin $owner) => Admin::query()->whereKey($owner->id)->delete(),
]);

test('staff accounts can still be deactivated and deleted freely', function () {
    $owner = owner();
    $staff = staffWith();

    app(UpdateAdmin::class)($owner, $staff, ['is_active' => false]);
    expect($staff->refresh()->is_active)->toBeFalse();

    app(DeleteAdmin::class)($owner, $staff);
    expect(Admin::query()->whereKey($staff->id)->exists())->toBeFalse();
});

test('new admins are active staff with the staff role and only grantable extras', function () {
    $owner = owner();

    $admin = app(CreateAdmin::class)($owner, ['name' => 'Sara', 'email' => 'sara@amoris.test', 'password' => 'secret-Passw0rd!'], [AdminPermission::PaymentsUpdate]);

    expect($admin->role)->toBe(AdminRole::Staff)
        ->and($admin->is_active)->toBeTrue()
        ->and($admin->hasRole(AdminPermission::STAFF_ROLE))->toBeTrue()
        ->and($admin->holds(AdminPermission::PaymentsUpdate))->toBeTrue()
        ->and($admin->holds(AdminPermission::SettingsManage))->toBeFalse();
});

test('an admins.manage staff member cannot grant or revoke a permission they do not hold', function () {
    $manager = staffWith(AdminPermission::AdminsManage);
    $target = staffWith(AdminPermission::SettingsManage);

    expect(fn () => app(UpdateAdmin::class)($manager, $target, [], []))->toThrow(AuthorizationException::class);
    expect($target->refresh()->holds(AdminPermission::SettingsManage))->toBeTrue();

    expect(fn () => app(UpdateAdmin::class)($manager, $target, [], [AdminPermission::SettingsManage, AdminPermission::PaymentsUpdate]))
        ->toThrow(AuthorizationException::class);
});

test('an admins.manage staff member cannot edit or delete an account holding permissions they lack', function () {
    $manager = staffWith(AdminPermission::AdminsManage);
    $stronger = staffWith(AdminPermission::SettingsManage);
    $peer = staffWith();

    // Setting a new password on the stronger account would be a takeover of settings.manage.
    expect(fn () => app(UpdateAdmin::class)($manager, $stronger, ['password' => 'taken-Over-passw0rd']))->toThrow(AuthorizationException::class)
        ->and(fn () => app(DeleteAdmin::class)($manager, $stronger))->toThrow(AuthorizationException::class)
        ->and(Hash::check('password', $stronger->refresh()->password))->toBeTrue();

    app(UpdateAdmin::class)($manager, $peer, ['name' => 'Peer']);
    expect($peer->refresh()->name)->toBe('Peer');

    // The owner may edit anyone but themselves.
    app(UpdateAdmin::class)(owner(), $stronger, ['name' => 'Renamed']);
    expect($stronger->refresh()->name)->toBe('Renamed');
});

test('only the owner changes another account’s email or password', function () {
    $manager = staffWith(AdminPermission::AdminsManage);
    $peer = staffWith();

    expect(fn () => app(UpdateAdmin::class)($manager, $peer, ['password' => 'new-Passw0rd-123']))->toThrow(AuthorizationException::class)
        ->and(fn () => app(UpdateAdmin::class)($manager, $peer, ['email' => 'mine@amoris.test']))->toThrow(AuthorizationException::class);

    // Same email posted back unchanged is fine (name edits keep working).
    app(UpdateAdmin::class)($manager, $peer, ['name' => 'Peer', 'email' => $peer->email]);
    expect($peer->refresh()->name)->toBe('Peer');

    app(UpdateAdmin::class)(owner(), $peer, ['email' => 'peer@amoris.test', 'password' => 'new-Passw0rd-123']);
    expect($peer->refresh()->email)->toBe('peer@amoris.test')->and(Hash::check('new-Passw0rd-123', $peer->password))->toBeTrue();
});
