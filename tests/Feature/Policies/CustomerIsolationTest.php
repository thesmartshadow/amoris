<?php

use App\Domain\Orders\RulesSnapshot;
use App\Enums\CancelPolicy;
use App\Enums\DeliveryFeeMode;
use App\Enums\StockDeductionMode;
use App\Models\Address;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\User;
use App\Models\WishlistItem;
use Illuminate\Support\Facades\Gate;

/**
 * DOMAIN.md §6.1: customer A can never reach customer B's orders, addresses, wishlist or cart.
 */
dataset('owned records', [
    'order' => [fn (User $owner) => Order::factory()->for($owner)->create(), ['view', 'cancel']],
    'address' => [fn (User $owner) => Address::factory()->for($owner)->create(), ['view', 'update', 'delete']],
    'wishlist item' => [fn (User $owner) => WishlistItem::factory()->for($owner)->create(), ['view', 'delete']],
    'cart' => [fn (User $owner) => Cart::factory()->forUser($owner)->create(), ['view', 'update', 'delete']],
    'cart item' => [fn (User $owner) => CartItem::factory()->for(Cart::factory()->forUser($owner))->create(), ['update', 'delete']],
]);

test('the owner may act on their own record', function (Closure $make, array $abilities) {
    $owner = User::factory()->create();
    $record = $make($owner);

    foreach ($abilities as $ability) {
        expect(Gate::forUser($owner)->allows($ability, $record))->toBeTrue("{$ability} own");
    }
})->with('owned records');

test('another customer is denied every ability on it', function (Closure $make, array $abilities) {
    $record = $make(User::factory()->create());
    $intruder = User::factory()->create();

    foreach ($abilities as $ability) {
        expect(Gate::forUser($intruder)->denies($ability, $record))->toBeTrue("{$ability} foreign");
    }
})->with('owned records');

test('a guest cart is not reachable through the policy by any customer', function () {
    $guestCart = Cart::factory()->create();

    expect(Gate::forUser(User::factory()->create())->denies('view', $guestCart))->toBeTrue();
});

test('a customer cannot cancel their own order once the snapshot policy stops allowing it', function () {
    $owner = User::factory()->create();
    $order = Order::factory()->for($owner)->create([
        'rules_snapshot' => new RulesSnapshot(StockDeductionMode::OnPlace, DeliveryFeeMode::PerGovernorate, null, CancelPolicy::None),
    ]);

    expect(Gate::forUser($owner)->denies('cancel', $order))->toBeTrue();
});

test('customers can never update, mark paid or delete an order, even their own', function (string $ability) {
    $owner = User::factory()->create();
    $order = Order::factory()->for($owner)->create();

    expect(Gate::forUser($owner)->denies($ability, $order))->toBeTrue();
})->with(['update', 'markPaid', 'delete', 'forceDelete']);

test('customers are denied every admin-only resource', function (string $model, string $ability) {
    $customer = User::factory()->create();

    expect(Gate::forUser($customer)->denies($ability, $model))->toBeTrue();
})->with([
    ['App\Models\Product', 'create'],
    ['App\Models\Product', 'viewAny'],
    ['App\Models\Brand', 'create'],
    ['App\Models\Governorate', 'create'],
    ['App\Models\HomeSection', 'create'],
    ['App\Models\Banner', 'create'],
    ['App\Models\User', 'viewAny'],
    ['App\Models\Admin', 'viewAny'],
    ['App\Models\SettingsAudit', 'viewAny'],
    ['App\Models\StockMovement', 'viewAny'],
]);
