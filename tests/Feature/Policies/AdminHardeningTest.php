<?php

use App\Domain\Auth\AdminPermission;
use App\Domain\Catalog\StockLedger;
use App\Enums\AdminRole;
use App\Enums\OrderStatus;
use App\Enums\StockMovementReason;
use App\Models\Address;
use App\Models\Admin;
use App\Models\Banner;
use App\Models\Brand;
use App\Models\Category;
use App\Models\Governorate;
use App\Models\HomeSection;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusHistory;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\SettingsAudit;
use App\Models\StockMovement;
use App\Models\User;
use App\Models\WishlistItem;
use Database\Seeders\PermissionSeeder;
use Filament\Facades\Filament;
use Illuminate\Database\Eloquent\MassAssignmentException;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Gate;
use Spatie\MediaLibrary\MediaCollections\Models\Media;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

/**
 * Regression tests for the P02 security audit: the owner holds every permission but never skips a
 * policy's structural rules, and Filament's bulk/strict abilities are answered explicitly.
 */
beforeEach(function () {
    $this->seed(PermissionSeeder::class);
});

function owner(): Admin
{
    return Admin::factory()->create(['role' => AdminRole::Owner]);
}

function staffWith(AdminPermission ...$extra): Admin
{
    $staff = Admin::factory()->create(['role' => AdminRole::Staff]);
    $staff->assignRole(AdminPermission::STAFF_ROLE);
    $staff->givePermissionTo(array_map(fn (AdminPermission $permission) => $permission->value, $extra));

    return $staff->fresh() ?? $staff;
}

test('the admin panel runs in strict authorization mode', function () {
    expect(Filament::getPanel('admin')->isAuthorizationStrict())->toBeTrue();
});

test('every panel-reachable model has a policy answering every Filament ability', function (string $model) {
    $policy = Gate::getPolicyFor($model);

    expect($policy)->not->toBeNull();

    foreach (['viewAny', 'view', 'create', 'update', 'delete', 'deleteAny', 'restore', 'restoreAny', 'forceDelete', 'forceDeleteAny', 'reorder', 'replicate'] as $ability) {
        expect(method_exists($policy, $ability))->toBeTrue("{$model}::{$ability}");
    }
})->with([
    Product::class, ProductVariant::class, Brand::class, Category::class, Governorate::class, HomeSection::class,
    Banner::class, Order::class, OrderItem::class, OrderStatusHistory::class, StockMovement::class,
    SettingsAudit::class, User::class, Admin::class, Address::class, WishlistItem::class,
    Role::class, Permission::class, Media::class,
]);

test('nobody bulk-deletes, creates or replicates orders', function (Closure $actor, string $ability) {
    expect(Gate::forUser($actor())->denies($ability, Order::class))->toBeTrue();
})->with([
    'owner' => fn () => owner(),
    'staff' => fn () => staffWith(),
])->with(['deleteAny', 'forceDeleteAny', 'restoreAny', 'create']);

test('bulk delete of products needs products.delete', function () {
    expect(Gate::forUser(staffWith())->denies('deleteAny', Product::class))->toBeTrue()
        ->and(Gate::forUser(staffWith(AdminPermission::ProductsDelete))->allows('deleteAny', Product::class))->toBeTrue();
});

test('the ledger and the settings audit stay append-only for the owner too', function (string $ability, Closure $subject) {
    expect(Gate::forUser(owner())->denies($ability, $subject()))->toBeTrue();
})->with([
    'create movement' => ['create', fn () => StockMovement::class],
    'update movement' => ['update', fn () => ProductVariant::factory()->withStock(1)->create()->stockMovements()->sole()],
    'delete movement' => ['delete', fn () => ProductVariant::factory()->withStock(1)->create()->stockMovements()->sole()],
    'bulk delete movements' => ['deleteAny', fn () => StockMovement::class],
    'update audit' => ['update', fn () => SettingsAudit::query()->create(['group' => 'g', 'name' => 'n'])],
    'delete audit' => ['delete', fn () => SettingsAudit::query()->create(['group' => 'g', 'name' => 'n'])],
    'edit order item' => ['update', fn () => OrderItem::factory()->create()],
]);

test('the owner cannot cancel an order that is already finished', function (OrderStatus $status) {
    expect(Gate::forUser(owner())->denies('cancel', Order::factory()->status($status)->create()))->toBeTrue();
})->with([OrderStatus::Completed, OrderStatus::Cancelled]);

test('the owner cannot act on a customer\'s own records', function () {
    expect(Gate::forUser(owner())->denies('update', Address::factory()->create()))->toBeTrue()
        ->and(Gate::forUser(owner())->denies('delete', User::factory()->create()))->toBeTrue();
});

test('a deactivated admin is denied raw permission checks they would otherwise hold', function (string $permission) {
    $staff = staffWith();
    $staff->update(['is_active' => false]);

    expect(Gate::forUser($staff->fresh())->denies($permission))->toBeTrue()
        ->and(Gate::forUser(staffWith())->allows($permission))->toBeTrue();
})->with(['orders.view', 'stock.update']);

test('only the owner edits roles such as the shared staff role', function () {
    $role = Role::findByName(AdminPermission::STAFF_ROLE, AdminPermission::GUARD);

    expect(Gate::forUser(staffWith(AdminPermission::AdminsManage))->denies('update', $role))->toBeTrue()
        ->and(Gate::forUser(owner())->allows('update', $role))->toBeTrue();
});

test('admins.manage cannot mint or edit owners', function () {
    $manager = staffWith(AdminPermission::AdminsManage);
    $colleague = staffWith();

    expect(Gate::forUser($manager)->denies('changeRole', $colleague))->toBeTrue()
        ->and(Gate::forUser($manager)->denies('update', owner()))->toBeTrue()
        ->and(Gate::forUser(owner())->allows('changeRole', $colleague))->toBeTrue();
});

test('a permission can only be granted by someone who holds it', function () {
    $manager = staffWith(AdminPermission::AdminsManage);
    $colleague = staffWith();

    expect(Gate::forUser($manager)->allows('grantPermission', [$colleague, AdminPermission::OrdersView]))->toBeTrue()
        ->and(Gate::forUser($manager)->denies('grantPermission', [$colleague, AdminPermission::SettingsManage]))->toBeTrue()
        ->and(Gate::forUser(owner())->allows('grantPermission', [$colleague, AdminPermission::SettingsManage]))->toBeTrue();
});

test('the admin role cannot be mass-assigned', function () {
    expect(fn () => (new Admin)->fill(['role' => AdminRole::Owner]))->toThrow(MassAssignmentException::class);
});

test('a second placement movement for the same order line is rejected by the database', function () {
    $variant = ProductVariant::factory()->withStock(5)->create();
    $order = Order::factory()->create();
    app(StockLedger::class)->adjust($variant, -1, StockMovementReason::OrderPlaced, order: $order);

    expect(fn () => app(StockLedger::class)->adjust($variant, -1, StockMovementReason::OrderPlaced, order: $order))
        ->toThrow(QueryException::class, 'stock_movements_once_per_order_line');
    expect($variant->refresh()->stock)->toBe(4);
});
