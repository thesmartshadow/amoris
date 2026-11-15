<?php

use App\Domain\Auth\AdminPermission;
use App\Enums\AdminRole;
use App\Enums\OrderStatus;
use App\Models\Address;
use App\Models\Admin;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Gate;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
});

function staffMember(): Admin
{
    $staff = Admin::factory()->create(['role' => AdminRole::Staff]);
    $staff->assignRole(AdminPermission::STAFF_ROLE);

    return $staff;
}

test('staff get exactly the operational defaults', function () {
    $granted = staffMember()->getAllPermissions()->pluck('name')->sort()->values()->all();

    expect($granted)->toBe(['orders.update', 'orders.view', 'products.view', 'stock.update']);
});

test('staff may run orders and stock', function (string $ability, Closure $subject) {
    expect(Gate::forUser(staffMember())->allows($ability, $subject()))->toBeTrue();
})->with([
    'view order' => ['view', fn () => Order::factory()->create()],
    'update order' => ['update', fn () => Order::factory()->create()],
    'cancel order' => ['cancel', fn () => Order::factory()->create()],
    'view products' => ['viewAny', fn () => Product::class],
    'update stock' => ['updateStock', fn () => ProductVariant::factory()->create()],
]);

test('staff are denied money, settings, admins and catalog edits by default', function (string $ability, Closure $subject) {
    expect(Gate::forUser(staffMember())->denies($ability, $subject()))->toBeTrue();
})->with([
    'mark paid' => ['markPaid', fn () => Order::factory()->create()],
    'finance dashboard' => [AdminPermission::DashboardFinance->value, fn () => null],
    'settings' => [AdminPermission::SettingsManage->value, fn () => null],
    'manage admins' => ['viewAny', fn () => Admin::class],
    'edit products' => ['update', fn () => Product::factory()->create()],
    'customers' => ['view', fn () => Address::factory()->create()],
]);

test('a permission the owner grants to one staff member takes effect', function () {
    $staff = staffMember();
    $order = Order::factory()->create();
    expect(Gate::forUser($staff)->denies('markPaid', $order))->toBeTrue();

    $staff->givePermissionTo(AdminPermission::PaymentsUpdate->value);

    expect(Gate::forUser($staff->fresh())->allows('markPaid', $order))->toBeTrue();
});

test('the owner may do everything else', function (string $ability, Closure $subject) {
    $owner = Admin::factory()->create(['role' => AdminRole::Owner]);

    expect(Gate::forUser($owner)->allows($ability, $subject()))->toBeTrue();
})->with([
    'mark paid' => ['markPaid', fn () => Order::factory()->create()],
    'finance dashboard' => [AdminPermission::DashboardFinance->value, fn () => null],
    'settings' => [AdminPermission::SettingsManage->value, fn () => null],
    'delete a product' => ['delete', fn () => Product::factory()->create()],
    'delete a staff admin' => ['delete', fn () => Admin::factory()->create()],
]);

test('nobody deletes an order, not even the owner', function (string $ability) {
    $owner = Admin::factory()->create(['role' => AdminRole::Owner]);

    expect(Gate::forUser($owner)->denies($ability, Order::factory()->create()))->toBeTrue();
})->with(['delete', 'forceDelete', 'restore']);

test('the owner cannot edit or delete their own admin account', function (string $ability) {
    $owner = Admin::factory()->create(['role' => AdminRole::Owner]);

    expect(Gate::forUser($owner)->denies($ability, $owner))->toBeTrue();
})->with(['update', 'delete']);

test('an admin manager cannot edit their own account or permissions', function () {
    $manager = staffMember();
    $manager->givePermissionTo(AdminPermission::AdminsManage->value);

    expect(Gate::forUser($manager->fresh())->denies('update', $manager))->toBeTrue()
        ->and(Gate::forUser($manager->fresh())->allows('update', staffMember()))->toBeTrue();
});

test('a deactivated admin is denied everything, owner included', function (AdminRole $role) {
    $admin = Admin::factory()->create(['role' => $role, 'is_active' => false]);
    $admin->assignRole(AdminPermission::STAFF_ROLE);

    expect(Gate::forUser($admin)->denies('view', Order::factory()->create()))->toBeTrue()
        ->and(Gate::forUser($admin)->denies(AdminPermission::SettingsManage->value))->toBeTrue();
})->with([AdminRole::Owner, AdminRole::Staff]);

test('staff cannot cancel an order that is already finished', function () {
    $order = Order::factory()->status(OrderStatus::Completed)->create();

    expect(Gate::forUser(staffMember())->denies('cancel', $order))->toBeTrue();
});
