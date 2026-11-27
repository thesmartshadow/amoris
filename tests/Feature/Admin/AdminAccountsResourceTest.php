<?php

use App\Actions\Admins\UpdateAdmin;
use App\Actions\Admins\UpdateStaffRolePermissions;
use App\Domain\Auth\AdminPermission;
use App\Enums\AdminAuditAction;
use App\Enums\AdminRole;
use App\Filament\Pages\StaffPermissions;
use App\Filament\Resources\Admins\Pages\CreateAdmin;
use App\Filament\Resources\Admins\Pages\EditAdmin;
use App\Filament\Resources\Admins\Pages\ListAdmins;
use App\Models\Admin;
use App\Models\AdminAudit;
use Database\Seeders\PermissionSeeder;
use Filament\Actions\DeleteAction;
use Illuminate\Auth\Access\AuthorizationException;
use Livewire\Livewire;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
});

test('the owner lists, creates and edits staff accounts', function () {
    $owner = owner();
    $staff = staffWith();
    $this->actingAs($owner, 'admin');

    Livewire::test(ListAdmins::class)->assertCanSeeTableRecords([$owner, $staff]);

    Livewire::test(CreateAdmin::class)
        ->fillForm([
            'name' => 'Noor',
            'email' => 'noor@amoris.test',
            'password' => 'Str0ng-passw0rd!',
            'extra_permissions' => [AdminPermission::PaymentsUpdate->value],
        ])
        ->call('create')
        ->assertHasNoFormErrors();

    $created = Admin::query()->where('email', 'noor@amoris.test')->firstOrFail();
    expect($created->role)->toBe(AdminRole::Staff)
        ->and($created->holds(AdminPermission::PaymentsUpdate))->toBeTrue();

    Livewire::test(EditAdmin::class, ['record' => $staff->id])
        ->fillForm(['is_active' => false, 'extra_permissions' => [AdminPermission::CustomersView->value]])
        ->call('save')
        ->assertHasNoFormErrors();

    $staff->refresh();
    expect($staff->is_active)->toBeFalse()
        ->and($staff->holds(AdminPermission::CustomersView))->toBeFalse() // inactive holds nothing
        ->and($staff->getDirectPermissions()->pluck('name')->all())->toBe([AdminPermission::CustomersView->value]);
});

test('the owner promotes staff to owner from the edit page', function () {
    $owner = owner();
    $staff = staffWith();
    $this->actingAs($owner, 'admin');

    Livewire::test(EditAdmin::class, ['record' => $staff->id])
        ->assertFormFieldIsVisible('role')
        ->fillForm(['role' => AdminRole::Owner->value])
        ->call('save')
        ->assertHasNoFormErrors();

    expect($staff->refresh()->role)->toBe(AdminRole::Owner);
});

test('nobody opens their own account in the admin resource', function () {
    $owner = owner();
    $this->actingAs($owner, 'admin');

    $this->get(EditAdmin::getUrl(['record' => $owner]))->assertForbidden();
});

test('the owner deletes staff, never an owner', function () {
    $owner = owner();
    $otherOwner = owner();
    $staff = staffWith();
    $this->actingAs($owner, 'admin');

    Livewire::test(EditAdmin::class, ['record' => $staff->id])->callAction(DeleteAction::class);
    expect(Admin::query()->whereKey($staff->id)->exists())->toBeFalse();

    Livewire::test(EditAdmin::class, ['record' => $otherOwner->id])->assertActionHidden(DeleteAction::class);
});

test('staff without admins.manage cannot open the admin accounts', function () {
    $this->actingAs(staffWith(), 'admin');

    $this->get(ListAdmins::getUrl())->assertForbidden();
    $this->get(CreateAdmin::getUrl())->assertForbidden();
});

test('an admins.manage staff member manages staff but not owners, roles or permissions they lack', function () {
    $manager = staffWith(AdminPermission::AdminsManage);
    $owner = owner();
    $staff = staffWith();
    $this->actingAs($manager, 'admin');

    $this->get(EditAdmin::getUrl(['record' => $owner]))->assertForbidden();

    Livewire::test(EditAdmin::class, ['record' => $staff->id])
        ->assertFormFieldIsHidden('role')
        ->fillForm(['name' => 'Renamed'])
        ->call('save')
        ->assertHasNoFormErrors();
    expect($staff->refresh()->name)->toBe('Renamed');

    // The checkbox is disabled in the UI; posting it anyway is rejected by the form's option check.
    Livewire::test(EditAdmin::class, ['record' => $staff->id])
        ->fillForm(['extra_permissions' => [AdminPermission::SettingsManage->value]])
        ->call('save')
        ->assertHasFormErrors(['extra_permissions.0']);
    expect($staff->refresh()->getDirectPermissions())->toBeEmpty();

    // ...and the Action refuses it on its own (no reliance on the form).
    expect(fn () => app(UpdateAdmin::class)($manager, $staff, [], [AdminPermission::SettingsManage]))
        ->toThrow(AuthorizationException::class);
});

test('only the owner edits the shared staff permissions', function () {
    $this->actingAs(staffWith(AdminPermission::AdminsManage), 'admin');
    $this->get(StaffPermissions::getUrl())->assertForbidden();

    $this->actingAs(owner(), 'admin');
    $this->get(StaffPermissions::getUrl())->assertOk();

    Livewire::test(StaffPermissions::class)
        ->fillForm(['permissions' => [AdminPermission::OrdersView->value, AdminPermission::CustomersView->value]])
        ->call('save')
        ->assertNotified();

    expect(AdminPermission::staffRolePermissionNames())->toEqualCanonicalizing([AdminPermission::OrdersView->value, AdminPermission::CustomersView->value])
        ->and(staffWith()->holds(AdminPermission::CustomersView))->toBeTrue()
        ->and(staffWith()->holds(AdminPermission::StockUpdate))->toBeFalse();
});

test('the profile page opens for any active admin', function () {
    $this->actingAs(staffWith(), 'admin');

    $this->get('/admin/profile')->assertOk();
});

test('P09: the owner requires an authenticator app for one staff account; a manager does not see the switch', function () {
    $owner = owner();
    $staff = staffWith();
    $manager = staffWith(AdminPermission::AdminsManage);

    $this->actingAs($owner, 'admin');
    Livewire::test(EditAdmin::class, ['record' => $staff->id])
        ->assertFormFieldIsVisible('mfa_required')
        ->fillForm(['mfa_required' => true])
        ->call('save')
        ->assertHasNoFormErrors();
    expect($staff->refresh()->mfa_required)->toBeTrue();

    $other = staffWith();
    $this->actingAs($manager, 'admin');
    Livewire::test(EditAdmin::class, ['record' => $other->id])
        ->assertFormFieldIsHidden('mfa_required')
        ->fillForm(['mfa_required' => true])
        ->call('save');
    expect($other->refresh()->mfa_required)->toBeFalse();
});

test('P09: account changes land in the audit trail without secrets', function () {
    $owner = owner();
    $staff = staffWith();
    $this->actingAs($owner, 'admin');

    Livewire::test(EditAdmin::class, ['record' => $staff->id])
        ->fillForm(['name' => 'New Name', 'password' => 'An0ther-Str0ng-pass!', 'extra_permissions' => [AdminPermission::CustomersView->value]])
        ->call('save')
        ->assertHasNoFormErrors();
    Livewire::test(EditAdmin::class, ['record' => $staff->id])
        ->fillForm(['role' => AdminRole::Owner->value])
        ->call('save');

    $audits = AdminAudit::query()->where('admin_id', $staff->id)->orderBy('id')->get();
    expect($audits->pluck('action')->all())->toBe([AdminAuditAction::Updated, AdminAuditAction::PermissionsChanged, AdminAuditAction::RoleChanged])
        ->and($audits[0]->actor_id)->toBe($owner->id)
        ->and($audits[0]->details['fields'])->toContain('name', 'password')
        ->and($audits[0]->details['values'])->toBe(['name' => 'New Name'])
        ->and(json_encode($audits))->not->toContain('An0ther')
        ->and($audits[2]->details)->toEqual(['from' => 'staff', 'to' => 'owner']);
});

// Demo prep 2026-11-27: an extra permission the owner later adds to the shared staff role stayed on
// the account as a direct permission, so the edit form loaded a value its checkbox list no longer
// offers and refused every save («القيمة المختارة في extra permissions غير صالحة»).
test('an extra permission later added to the staff role does not block saving the account, and is kept', function () {
    $this->actingAs(owner(), 'admin');
    $staff = staffWith(AdminPermission::PaymentsUpdate);
    app(UpdateStaffRolePermissions::class)(owner(), [
        ...array_map(fn (string $name): AdminPermission => AdminPermission::from($name), AdminPermission::staffRolePermissionNames()),
        AdminPermission::PaymentsUpdate,
    ]);

    Livewire::test(EditAdmin::class, ['record' => $staff->id])
        ->assertFormSet(['extra_permissions' => []])
        ->fillForm(['name' => 'Sara', 'extra_permissions' => [AdminPermission::CustomersView->value]])
        ->call('save')
        ->assertHasNoFormErrors();

    $staff->refresh();
    expect($staff->name)->toBe('Sara')
        ->and($staff->getDirectPermissions()->pluck('name')->sort()->values()->all())
        ->toBe([AdminPermission::CustomersView->value, AdminPermission::PaymentsUpdate->value]);
});
