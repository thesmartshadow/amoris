<?php

use App\Domain\Catalog\StockLedger;
use App\Domain\Orders\RulesSnapshot;
use App\Enums\CancelPolicy;
use App\Enums\DeliveryFeeMode;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\StockDeductionMode;
use App\Enums\StockMovementReason;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\ProductVariant;
use App\Models\User;
use App\Settings\OrderSettings;
use Inertia\Testing\AssertableInertia as Assert;

/**
 * A customer's order placed under `$policy` (snapshotted), with 2 bottles deducted at placement.
 */
function customerOrder(User $user, CancelPolicy $policy, OrderStatus $status = OrderStatus::New): Order
{
    $variant = ProductVariant::factory()->withStock(5)->create(['price' => 50000]);
    $order = Order::factory()->for($user)->status($status)->create([
        'subtotal' => 100000,
        'total' => 100000,
        'rules_snapshot' => new RulesSnapshot(StockDeductionMode::OnPlace, DeliveryFeeMode::PerGovernorate, null, $policy),
    ]);
    OrderItem::factory()->create([
        'order_id' => $order->id, 'variant_id' => $variant->id, 'product_id' => $variant->product_id,
        'sku' => $variant->sku, 'unit_price' => 50000, 'qty' => 2, 'line_total' => 100000,
    ]);
    app(StockLedger::class)->apply([$variant->id => -2], StockMovementReason::OrderPlaced, $order);
    $order->forceFill(['stock_deducted_at' => now()])->save();

    return $order->refresh();
}

test('the cancel button and the cancel itself follow the snapshotted policy for each status', function (CancelPolicy $policy, OrderStatus $status, bool $allowed) {
    $user = User::factory()->create();
    $order = customerOrder($user, $policy, $status);
    $variant = ProductVariant::query()->findOrFail($order->items()->value('variant_id'));

    $this->actingAs($user)->get("/ar/account/orders/{$order->number}")
        ->assertInertia(fn (Assert $page) => $page->where('order.canCancel', $allowed));

    $response = $this->actingAs($user)->from("/ar/account/orders/{$order->number}")
        ->post("/ar/account/orders/{$order->number}/cancel")
        ->assertRedirect("/ar/account/orders/{$order->number}");

    if ($allowed) {
        $response->assertSessionHasNoErrors();
        expect($order->fresh()->status)->toBe(OrderStatus::Cancelled)
            ->and($variant->fresh()->stock)->toBe(5)
            ->and($order->statusHistory()->latest('id')->first())
            ->to_status->toBe(OrderStatus::Cancelled)
            ->user_id->toBe($user->id)
            ->admin_id->toBeNull();
    } else {
        $response->assertSessionHasErrors('cancel');
        expect($order->fresh()->status)->toBe($status)
            ->and($variant->fresh()->stock)->toBe(3);
    }
})->with([
    'none / new' => [CancelPolicy::None, OrderStatus::New, false],
    'new / new' => [CancelPolicy::New, OrderStatus::New, true],
    'new / confirmed' => [CancelPolicy::New, OrderStatus::Confirmed, false],
    'confirmed / new' => [CancelPolicy::Confirmed, OrderStatus::New, true],
    'confirmed / confirmed' => [CancelPolicy::Confirmed, OrderStatus::Confirmed, true],
    'confirmed / preparing' => [CancelPolicy::Confirmed, OrderStatus::Preparing, false],
    'confirmed / completed' => [CancelPolicy::Confirmed, OrderStatus::Completed, false],
    'confirmed / cancelled' => [CancelPolicy::Confirmed, OrderStatus::Cancelled, false],
]);

test('changing the setting later never changes what an existing order allows', function () {
    $user = User::factory()->create();
    $order = customerOrder($user, CancelPolicy::None);

    $settings = app(OrderSettings::class);
    $settings->customer_cancel_until = CancelPolicy::Confirmed;
    $settings->save();

    $this->actingAs($user)->post("/en/account/orders/{$order->number}/cancel")->assertSessionHasErrors('cancel');
    expect($order->fresh()->status)->toBe(OrderStatus::New);
});

test('a paid order is never cancelled by the customer, and a repeated cancel restores stock once', function () {
    $user = User::factory()->create();
    $paid = customerOrder($user, CancelPolicy::Confirmed);
    $paid->forceFill(['payment_status' => PaymentStatus::Paid, 'paid_at' => now()])->save();

    $this->actingAs($user)->post("/en/account/orders/{$paid->number}/cancel")->assertSessionHasErrors('cancel');
    expect($paid->fresh()->status)->toBe(OrderStatus::New);

    $order = customerOrder($user, CancelPolicy::New);
    $variant = ProductVariant::query()->findOrFail($order->items()->value('variant_id'));
    $this->actingAs($user)->post("/en/account/orders/{$order->number}/cancel")->assertSessionHasNoErrors();
    $this->actingAs($user)->post("/en/account/orders/{$order->number}/cancel")->assertSessionHasErrors('cancel');

    expect($variant->fresh()->stock)->toBe(5);
});
