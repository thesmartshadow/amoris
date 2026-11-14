<?php

use App\Domain\Orders\RulesSnapshot;
use App\Enums\CancelPolicy;
use App\Enums\DeliveryFeeMode;
use App\Enums\OrderStatus;
use App\Enums\StockDeductionMode;
use App\Models\Order;
use App\Settings\CommerceSettings;
use App\Settings\DeliverySettings;
use App\Settings\OrderSettings;

it('captures the behaviour settings in force', function () {
    $commerce = app(CommerceSettings::class);
    $commerce->stock_deduction = StockDeductionMode::OnConfirm;
    $commerce->save();
    $delivery = app(DeliverySettings::class);
    $delivery->fee_mode = DeliveryFeeMode::Flat;
    $delivery->flat_fee = 5_000;
    $delivery->save();

    expect(RulesSnapshot::current())->toEqual(new RulesSnapshot(StockDeductionMode::OnConfirm, DeliveryFeeMode::Flat, 5_000, CancelPolicy::New));
});

it('keeps an existing order on the rules it was placed under', function () {
    $order = Order::factory()->create();

    $orders = app(OrderSettings::class);
    $orders->customer_cancel_until = CancelPolicy::None;
    $orders->save();
    $commerce = app(CommerceSettings::class);
    $commerce->stock_deduction = StockDeductionMode::OnConfirm;
    $commerce->save();

    $order->refresh();

    expect($order->rules_snapshot->stockDeduction)->toBe(StockDeductionMode::OnPlace)
        ->and($order->rules_snapshot->customerCancelUntil)->toBe(CancelPolicy::New)
        ->and($order->customerMayCancel())->toBeTrue();
});

it('lets the snapshot decide whether the customer may cancel', function (CancelPolicy $policy, OrderStatus $status, bool $allowed) {
    $order = Order::factory()->status($status)->create([
        'rules_snapshot' => new RulesSnapshot(StockDeductionMode::OnPlace, DeliveryFeeMode::PerGovernorate, null, $policy),
    ]);

    expect($order->refresh()->customerMayCancel())->toBe($allowed);
})->with([
    'new policy, new order' => [CancelPolicy::New, OrderStatus::New, true],
    'new policy, confirmed order' => [CancelPolicy::New, OrderStatus::Confirmed, false],
    'confirmed policy, confirmed order' => [CancelPolicy::Confirmed, OrderStatus::Confirmed, true],
    'none policy, new order' => [CancelPolicy::None, OrderStatus::New, false],
]);

it('rejects a snapshot of an unknown version', function () {
    expect(fn () => RulesSnapshot::fromArray(['v' => 2, 'stock_deduction' => 'on_place', 'delivery_fee_mode' => 'flat', 'customer_cancel_until' => 'new']))
        ->toThrow(InvalidArgumentException::class);
});

it('round-trips through its array form', function () {
    $snapshot = new RulesSnapshot(StockDeductionMode::OnConfirm, DeliveryFeeMode::OnCall, null, CancelPolicy::Confirmed);

    expect(RulesSnapshot::fromArray($snapshot->toArray()))->toEqual($snapshot);
});
