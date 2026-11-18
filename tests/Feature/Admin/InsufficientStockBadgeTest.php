<?php

use App\Domain\Orders\RulesSnapshot;
use App\Enums\CancelPolicy;
use App\Enums\DeliveryFeeMode;
use App\Enums\OrderStatus;
use App\Enums\StockDeductionMode;
use App\Filament\Resources\Orders\Pages\ListOrders;
use App\Filament\Resources\Orders\Pages\ViewOrder;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\ProductVariant;
use Livewire\Livewire;

/*
 * on_confirm orders (Ali, §12.2): a new order whose lines exceed today's stock carries an
 * "insufficient stock" badge, computed when the page renders (no stored state), so staff know
 * before they call the customer.
 */

function orderWanting(int $qty, int $stock, StockDeductionMode $mode = StockDeductionMode::OnConfirm, OrderStatus $status = OrderStatus::New): Order
{
    $variant = ProductVariant::factory()->withStock($stock)->create(['price' => 50_000]);
    $order = Order::factory()->status($status)->create([
        'subtotal' => 50_000 * $qty,
        'total' => 50_000 * $qty,
        'rules_snapshot' => new RulesSnapshot($mode, DeliveryFeeMode::PerGovernorate, null, CancelPolicy::New),
        'stock_deducted_at' => $mode === StockDeductionMode::OnPlace ? now() : null,
    ]);
    OrderItem::factory()->create([
        'order_id' => $order->id, 'variant_id' => $variant->id, 'product_id' => $variant->product_id,
        'sku' => $variant->sku, 'unit_price' => 50_000, 'qty' => $qty, 'line_total' => 50_000 * $qty,
    ]);

    return $order;
}

beforeEach(function () {
    $this->actingAs(owner(), 'admin');
});

test('the order list marks new on_confirm orders whose lines exceed the current stock', function () {
    $short = orderWanting(qty: 3, stock: 2);
    $enough = orderWanting(qty: 2, stock: 2);
    $deducted = orderWanting(qty: 3, stock: 0, mode: StockDeductionMode::OnPlace);
    $confirmed = orderWanting(qty: 3, stock: 0, status: OrderStatus::Confirmed);
    $label = __('admin.orders.insufficient_stock_badge', [], 'ar');

    Livewire::test(ListOrders::class)
        ->assertTableColumnStateSet('stock_warning', $label, $short)
        ->assertTableColumnStateNotSet('stock_warning', $label, $enough)
        ->assertTableColumnStateNotSet('stock_warning', $label, $deducted)
        ->assertTableColumnStateNotSet('stock_warning', $label, $confirmed);
});

test('the order page shows the badge and which line is short', function () {
    $short = orderWanting(qty: 3, stock: 1);

    Livewire::test(ViewOrder::class, ['record' => $short->id])
        ->assertSee(__('admin.orders.insufficient_stock_badge', [], 'ar'))
        ->assertSee(__('admin.orders.insufficient_stock_line', ['qty' => 3, 'stock' => 1], 'ar'));

    Livewire::test(ViewOrder::class, ['record' => orderWanting(qty: 1, stock: 5)->id])
        ->assertDontSee(__('admin.orders.insufficient_stock_badge', [], 'ar'));
});
