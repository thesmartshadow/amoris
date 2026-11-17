<?php

use App\Enums\HomeSectionType;
use App\Models\Address;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\HomeSection;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Database\Eloquent\MassAssignmentException;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

test('variant stock cannot go below zero even with a raw update', function () {
    $variant = ProductVariant::factory()->create();

    expect(fn () => DB::table('product_variants')->where('id', $variant->id)->update(['stock' => -1]))
        ->toThrow(QueryException::class, 'product_variants_stock_non_negative');
});

test('a compare-at price must be above the price', function (int $compareAt) {
    expect(fn () => ProductVariant::factory()->create(['price' => 50_000, 'compare_at_price' => $compareAt]))
        ->toThrow(QueryException::class, 'product_variants_compare_at_above_price');
})->with(['equal' => 50_000, 'lower' => 40_000]);

test('variant prices cannot be negative', function () {
    expect(fn () => ProductVariant::factory()->create(['price' => -1]))
        ->toThrow(QueryException::class, 'product_variants_price_non_negative');
});

test('a product cannot have two variants of the same size', function () {
    $variant = ProductVariant::factory()->create(['size_ml' => 100]);

    expect(fn () => ProductVariant::factory()->create(['product_id' => $variant->product_id, 'size_ml' => 100]))
        ->toThrow(QueryException::class, 'product_variants_product_id_size_ml_unique');
});

test('cart quantities must be between 1 and 99', function (int $qty) {
    expect(fn () => CartItem::factory()->create(['qty' => $qty]))
        ->toThrow(QueryException::class, 'cart_items_qty_range');
})->with(['zero' => 0, 'negative' => -2, 'above cap' => 100]);

test('a user has at most one cart', function () {
    $user = User::factory()->create();
    Cart::factory()->forUser($user)->create();

    expect(fn () => Cart::factory()->forUser($user)->create())
        ->toThrow(QueryException::class, 'carts_one_per_user');
});

test('a user has at most one default address', function () {
    $user = User::factory()->create();
    Address::factory()->for($user)->default()->create();

    expect(fn () => Address::factory()->for($user)->default()->create())
        ->toThrow(QueryException::class, 'addresses_one_default_per_user');
});

test('several non-default addresses per user are allowed', function () {
    $user = User::factory()->create();
    Address::factory()->for($user)->default()->create();
    Address::factory()->for($user)->count(2)->create();

    expect($user->addresses()->count())->toBe(3);
});

test('an order total must equal subtotal plus delivery fee', function () {
    expect(fn () => Order::factory()->create(['subtotal' => 10_000, 'delivery_fee' => 5_000, 'total' => 10_000]))
        ->toThrow(QueryException::class, 'orders_total_consistent');
});

test('the informational discount is not subtracted from the total', function () {
    $order = Order::factory()->create(['subtotal' => 90_000, 'discount_total' => 10_000, 'delivery_fee' => 5_000, 'total' => 95_000]);

    expect($order->total)->toBe(95_000);
});

test('stock cannot be restored before it was deducted', function () {
    expect(fn () => Order::factory()->create(['stock_restored_at' => now()]))
        ->toThrow(QueryException::class, 'orders_restore_after_deduct');
});

test('a paid order needs a paid_at timestamp', function () {
    expect(fn () => Order::factory()->create(['payment_status' => 'paid']))
        ->toThrow(QueryException::class, 'orders_paid_has_paid_at');
});

test('a line total must equal unit price times quantity', function () {
    expect(fn () => OrderItem::factory()->create(['unit_price' => 10_000, 'qty' => 2, 'line_total' => 10_000]))
        ->toThrow(QueryException::class, 'order_items_line_total');
});

test('order items keep their snapshot when the variant is deleted', function () {
    $variant = ProductVariant::factory()->create();
    $item = OrderItem::factory()->create(['variant_id' => $variant->id, 'product_id' => $variant->product_id, 'sku' => $variant->sku]);

    $variant->product->delete();

    expect($item->refresh())
        ->variant_id->toBeNull()
        ->product_id->toBeNull()
        ->sku->toBe($variant->sku);
});

test('orders survive the deletion of the customer account', function () {
    $order = Order::factory()->create();
    $email = $order->customer_email;

    $order->user?->delete();

    expect($order->refresh())
        ->user_id->toBeNull()
        ->customer_email->toBe($email);
});

test('phone numbers outside the Iraqi mobile format are rejected', function () {
    expect(fn () => Address::factory()->create(['phone' => '0712345678']))
        ->toThrow(QueryException::class, 'addresses_phone_format');
});

test('typed phone spellings are stored in the canonical form', function () {
    $address = Address::factory()->create(['phone' => '+964 782 311 1800']);

    expect($address->refresh()->phone)->toBe('07823111800');
});

test('each night scene exists at most once on the home page', function (HomeSectionType $scene) {
    HomeSection::factory()->ofType($scene)->create();

    expect(fn () => HomeSection::factory()->ofType($scene)->create())
        ->toThrow(QueryException::class, 'home_sections_one_per_scene');
})->with([HomeSectionType::Hero, HomeSectionType::NightStory, HomeSectionType::NightCollection]);

test('a cleared section settings value is stored as an empty object', function () {
    $section = HomeSection::factory()->create(['settings' => ['source' => 'flag']]);

    $section->update(['settings' => null]);

    expect($section->refresh()->settings)->toBe([])
        ->and(DB::table('home_sections')->where('id', $section->id)->value('settings'))->toBe('{}');
});

test('ordinary product sections may repeat', function () {
    HomeSection::factory()->ofType(HomeSectionType::CustomProducts)->count(2)->create();

    expect(HomeSection::query()->count())->toBe(2);
});

test('order numbers come from a database sequence', function () {
    $first = (int) DB::scalar("SELECT nextval('order_number_seq')");
    $second = (int) DB::scalar("SELECT nextval('order_number_seq')");

    expect($second)->toBe($first + 1);
});

test('order money, status and ownership cannot be mass-assigned', function (string $attribute, mixed $value) {
    expect(fn () => Order::factory()->create()->fill([$attribute => $value]))
        ->toThrow(MassAssignmentException::class);
})->with([
    'total' => ['total', 1],
    'payment status' => ['payment_status', 'paid'],
    'owner' => ['user_id', 1],
    'status' => ['status', 'completed'],
]);

test('order lines cannot be mass-assigned at all', function () {
    expect(fn () => (new OrderItem)->fill(['unit_price' => 1]))
        ->toThrow(MassAssignmentException::class);
});

test('a rules snapshot of an unknown version is rejected by the database', function () {
    $order = Order::factory()->create();

    expect(fn () => DB::table('orders')->where('id', $order->id)->update(['rules_snapshot' => json_encode(['v' => 2])]))
        ->toThrow(QueryException::class, 'orders_rules_snapshot_v1');
});

test('customers have no two-factor columns (no customer 2FA; owner MFA is planned for the admin panel)', function () {
    expect(Schema::getColumnListing('users'))
        ->not->toContain('two_factor_secret')
        ->not->toContain('two_factor_recovery_codes')
        ->not->toContain('two_factor_confirmed_at');
});
