<?php

use App\Actions\Orders\CancelOrder;
use App\Actions\Orders\MarkOrderPaid;
use App\Actions\Orders\SetDeliveryFee;
use App\Actions\Orders\TransitionOrder;
use App\Domain\Orders\Exceptions\IllegalOrderChange;
use App\Enums\CancelPolicy;
use App\Enums\DeliveryFeeMode;
use App\Enums\OrderStatus;
use App\Enums\StockDeductionMode;
use App\Models\Governorate;
use App\Models\Order;
use App\Models\User;
use App\Settings\CommerceSettings;
use App\Settings\DeliverySettings;
use App\Settings\OrderSettings;
use Inertia\Testing\AssertableInertia as Assert;

/*
 * Delivery fee per mode (DOMAIN §4) and rules frozen at placement (DOMAIN §9 rules_snapshot).
 */

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->actingAs($this->user);
});

test('the delivery fee follows the mode in force at placement', function (DeliveryFeeMode $mode, ?int $flat, ?int $governorateFee, ?int $expectedFee) {
    setSettings(DeliverySettings::class, ['fee_mode' => $mode, 'flat_fee' => $flat]);
    $governorate = Governorate::factory()->create(['delivery_fee' => $governorateFee]);
    cartWith($this->user, [[onSale(50_000, 5), 1]]);

    $page = checkoutPage();
    expect(collect($page['governorates'])->firstWhere('id', $governorate->id)['fee'])->toBe($expectedFee);
    $this->post('/ar/checkout', checkoutPayload($page, governorate: $governorate))->assertSessionHasNoErrors();

    $order = Order::query()->sole();
    expect($order)
        ->delivery_fee->toBe($expectedFee)
        ->total->toBe(50_000 + ($expectedFee ?? 0))
        ->and($order->rules_snapshot->deliveryFeeMode)->toBe($mode);

    // unknown fee: the success page says it is set by phone
    $this->get("/ar/checkout/done/{$order->number}")->assertInertia(fn (Assert $p) => $p
        ->where('order.deliveryFee', $expectedFee)
        ->where('order.feePending', $expectedFee === null));
})->with([
    'per governorate' => [DeliveryFeeMode::PerGovernorate, null, 6_000, 6_000],
    'per governorate, fee unknown' => [DeliveryFeeMode::PerGovernorate, null, null, null],
    'flat' => [DeliveryFeeMode::Flat, 4_000, 6_000, 4_000],
    'flat, owner left it empty' => [DeliveryFeeMode::Flat, null, 6_000, null],
    'on call' => [DeliveryFeeMode::OnCall, 4_000, 6_000, null],
]);

test('staff set an unknown fee later and the total follows; the mode changing later does not touch the order', function () {
    setSettings(DeliverySettings::class, ['fee_mode' => DeliveryFeeMode::OnCall]);
    $governorate = Governorate::factory()->create(['delivery_fee' => 6_000]);
    cartWith($this->user, [[onSale(50_000, 5), 1]]);
    submitCheckout(governorate: $governorate);
    $order = Order::query()->sole();

    setSettings(DeliverySettings::class, ['fee_mode' => DeliveryFeeMode::PerGovernorate]);
    expect($order->fresh())->delivery_fee->toBeNull()->total->toBe(50_000);

    app(SetDeliveryFee::class)(owner(), $order, 7_500);
    expect($order->fresh())->delivery_fee->toBe(7_500)->total->toBe(57_500);
});

test('an order placed on_place keeps that rule when the owner switches to on_confirm', function () {
    setSettings(CommerceSettings::class, ['stock_deduction' => StockDeductionMode::OnPlace]);
    $variant = onSale(50_000, 5);
    cartWith($this->user, [[$variant, 2]]);
    submitCheckout(governorate: Governorate::factory()->create());
    $order = Order::query()->sole();
    expect($variant->fresh()->stock)->toBe(3);

    setSettings(CommerceSettings::class, ['stock_deduction' => StockDeductionMode::OnConfirm]);
    app(TransitionOrder::class)(owner(), $order, OrderStatus::Confirmed);
    expect($variant->fresh()->stock)->toBe(3);

    app(TransitionOrder::class)(owner(), $order->fresh(), OrderStatus::Cancelled);
    expect($variant->fresh()->stock)->toBe(5);
});

test('an order placed on_confirm keeps that rule when the owner switches to on_place', function () {
    setSettings(CommerceSettings::class, ['stock_deduction' => StockDeductionMode::OnConfirm]);
    $variant = onSale(50_000, 5);
    cartWith($this->user, [[$variant, 2]]);
    submitCheckout(governorate: Governorate::factory()->create());
    $order = Order::query()->sole();

    setSettings(CommerceSettings::class, ['stock_deduction' => StockDeductionMode::OnPlace]);
    expect($variant->fresh()->stock)->toBe(5);
    app(TransitionOrder::class)(owner(), $order, OrderStatus::Confirmed);
    expect($variant->fresh()->stock)->toBe(3);
});

test('the cancel policy is the one snapshotted at placement', function () {
    setSettings(OrderSettings::class, ['customer_cancel_until' => CancelPolicy::None]);
    cartWith($this->user, [[onSale(50_000, 5), 1]]);
    submitCheckout(governorate: Governorate::factory()->create());
    $order = Order::query()->sole();

    setSettings(OrderSettings::class, ['customer_cancel_until' => CancelPolicy::Confirmed]);
    $this->post("/ar/account/orders/{$order->number}/cancel")->assertSessionHasErrors('cancel');
    expect($order->fresh()->status)->toBe(OrderStatus::New);
});

test('cancelling twice restores stock once; an order never deducted restores nothing', function () {
    setSettings(CommerceSettings::class, ['stock_deduction' => StockDeductionMode::OnPlace]);
    setSettings(OrderSettings::class, ['customer_cancel_until' => CancelPolicy::New]);
    $variant = onSale(50_000, 5);
    cartWith($this->user, [[$variant, 2]]);
    submitCheckout(governorate: Governorate::factory()->create());
    $placed = Order::query()->sole();

    app(CancelOrder::class)($this->user, $placed);
    expect(fn () => app(CancelOrder::class)($this->user, $placed->fresh()))->toThrow(IllegalOrderChange::class);
    expect($variant->fresh()->stock)->toBe(5);

    setSettings(CommerceSettings::class, ['stock_deduction' => StockDeductionMode::OnConfirm]);
    cartWith($this->user, [[$variant, 2]]);
    submitCheckout(governorate: Governorate::factory()->create());
    $never = Order::query()->latest('id')->first();
    app(TransitionOrder::class)(owner(), $never, OrderStatus::Cancelled);

    expect($variant->fresh()->stock)->toBe(5)
        ->and($never->fresh()->stock_restored_at)->toBeNull();
});

test('the customer\'s order steps list status changes only (fee and payment entries are not steps)', function () {
    cartWith($this->user, [[onSale(50_000, 5), 1]]);
    submitCheckout(governorate: Governorate::factory()->create());
    $order = Order::query()->sole();
    $owner = owner();
    app(TransitionOrder::class)($owner, $order, OrderStatus::Confirmed);
    app(SetDeliveryFee::class)($owner, $order->fresh(), 6_000);
    app(MarkOrderPaid::class)($owner, $order->fresh());

    $this->get("/ar/account/orders/{$order->number}")->assertInertia(fn (Assert $page) => $page
        ->where('order.history', fn ($history) => collect($history)->pluck('status')->all() === ['new', 'confirmed'])
        ->where('order.paymentStatus', 'paid'));
});
