<?php

use App\Actions\Orders\MarkOrderPaid;
use App\Actions\Orders\SetDeliveryFee;
use App\Actions\Orders\TransitionOrder;
use App\Actions\Orders\UnmarkOrderPaid;
use App\Domain\Auth\AdminPermission;
use App\Domain\Catalog\Exceptions\InsufficientStock;
use App\Domain\Catalog\StockLedger;
use App\Domain\Orders\Exceptions\IllegalOrderChange;
use App\Domain\Orders\RulesSnapshot;
use App\Enums\CancelPolicy;
use App\Enums\DeliveryFeeMode;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\StockDeductionMode;
use App\Enums\StockMovementReason;
use App\Filament\Resources\Customers\Pages\ListCustomers;
use App\Filament\Resources\Customers\Pages\ViewCustomer;
use App\Filament\Resources\Governorates\Pages\ManageGovernorates;
use App\Filament\Resources\Orders\Pages\ListOrders;
use App\Filament\Resources\Orders\Pages\ViewOrder;
use App\Models\Address;
use App\Models\Admin;
use App\Models\Governorate;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\ProductVariant;
use App\Models\StockMovement;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Filament\Actions\Testing\TestAction;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\Route;
use Livewire\Livewire;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
});

/**
 * An order for `$qty` of a variant that starts with `$stock`. In on_place mode the stock was
 * deducted at placement (as P07's PlaceOrder will do).
 */
function placedOrder(StockDeductionMode $mode = StockDeductionMode::OnPlace, int $stock = 5, int $qty = 2, ?int $fee = null): Order
{
    $variant = ProductVariant::factory()->withStock($stock)->create(['price' => 50000]);
    $order = Order::factory()->create([
        'subtotal' => 50000 * $qty,
        'delivery_fee' => $fee,
        'total' => 50000 * $qty + ($fee ?? 0),
        'rules_snapshot' => new RulesSnapshot($mode, DeliveryFeeMode::PerGovernorate, null, CancelPolicy::New),
    ]);
    OrderItem::factory()->create([
        'order_id' => $order->id, 'variant_id' => $variant->id, 'product_id' => $variant->product_id,
        'sku' => $variant->sku, 'unit_price' => 50000, 'qty' => $qty, 'line_total' => 50000 * $qty,
    ]);

    if ($mode === StockDeductionMode::OnPlace) {
        app(StockLedger::class)->apply([$variant->id => -$qty], StockMovementReason::OrderPlaced, $order);
        $order->forceFill(['stock_deducted_at' => now()])->save();
    }

    return $order->refresh();
}

function variantOf(Order $order): ProductVariant
{
    return ProductVariant::query()->findOrFail($order->items()->value('variant_id'));
}

test('staff walk an order through its lifecycle from the view page, with history', function () {
    $staff = staffWith();
    $this->actingAs($staff, 'admin');
    $order = placedOrder();

    Livewire::test(ViewOrder::class, ['record' => $order->id])
        ->assertActionVisible('to_confirmed')
        ->assertActionHidden('to_preparing')
        ->assertActionHidden('to_completed')
        ->callAction('to_confirmed', ['note' => 'اتصلت بالزبون'])
        ->assertActionHidden('to_confirmed')
        ->callAction('to_preparing')
        ->callAction('to_completed')
        ->assertActionHidden('to_cancelled');

    $order->refresh();
    expect($order->status)->toBe(OrderStatus::Completed)
        ->and($order->confirmed_at)->not->toBeNull()
        ->and($order->preparing_at)->not->toBeNull()
        ->and($order->completed_at)->not->toBeNull()
        ->and($order->statusHistory()->pluck('to_status')->map->value->all())->toBe(['confirmed', 'preparing', 'completed'])
        ->and($order->statusHistory()->first()?->admin_id)->toBe($staff->id)
        ->and($order->statusHistory()->first()?->note)->toBe('اتصلت بالزبون')
        ->and(variantOf($order)->stock)->toBe(3); // on_place: confirming deducts nothing more
});

test('an illegal transition is rejected even when the Action is called directly', function (OrderStatus $from, OrderStatus $to) {
    $order = placedOrder();
    $order->forceFill(['status' => $from, 'cancelled_at' => $from === OrderStatus::Cancelled ? now() : null])->save();

    expect(fn () => app(TransitionOrder::class)(owner(), $order, $to, 'x'))->toThrow(IllegalOrderChange::class);
    expect($order->refresh()->status)->toBe($from)->and($order->statusHistory()->count())->toBe(0);
})->with([
    'new → completed' => [OrderStatus::New, OrderStatus::Completed],
    'new → preparing' => [OrderStatus::New, OrderStatus::Preparing],
    'confirmed → new' => [OrderStatus::Confirmed, OrderStatus::New],
    'completed → cancelled' => [OrderStatus::Completed, OrderStatus::Confirmed],
    'cancelled → confirmed' => [OrderStatus::Cancelled, OrderStatus::Confirmed],
]);

test('on_confirm orders deduct stock when confirmed, from the order snapshot not today’s setting', function () {
    $order = placedOrder(StockDeductionMode::OnConfirm, stock: 5, qty: 2);
    expect(variantOf($order)->stock)->toBe(5);

    app(TransitionOrder::class)(owner(), $order, OrderStatus::Confirmed);

    $movement = StockMovement::query()->where('order_id', $order->id)->sole();
    expect(variantOf($order)->stock)->toBe(3)
        ->and($order->refresh()->stock_deducted_at)->not->toBeNull()
        ->and($movement->reason)->toBe(StockMovementReason::OrderConfirmed)
        ->and($movement->delta)->toBe(-2);
});

test('confirming an on_confirm order with too little stock fails and changes nothing', function () {
    $order = placedOrder(StockDeductionMode::OnConfirm, stock: 1, qty: 2);
    $this->actingAs(owner(), 'admin');

    Livewire::test(ViewOrder::class, ['record' => $order->id])
        ->callAction('to_confirmed')
        ->assertNotified(__('admin.orders.actions.insufficient_stock'));

    expect($order->refresh()->status)->toBe(OrderStatus::New)
        ->and($order->stock_deducted_at)->toBeNull()
        ->and(variantOf($order)->stock)->toBe(1);

    expect(fn () => app(TransitionOrder::class)(owner(), $order, OrderStatus::Confirmed))->toThrow(InsufficientStock::class);
});

test('cancelling restores deducted stock exactly once and needs a reason in the panel', function () {
    $this->actingAs(owner(), 'admin');
    $order = placedOrder(stock: 5, qty: 2);
    expect(variantOf($order)->stock)->toBe(3);

    Livewire::test(ViewOrder::class, ['record' => $order->id])
        ->callAction('to_cancelled', ['note' => ''])
        ->assertHasActionErrors(['note' => 'required']);
    expect($order->refresh()->status)->toBe(OrderStatus::New);

    Livewire::test(ViewOrder::class, ['record' => $order->id])
        ->callAction('to_cancelled', ['note' => 'الزبون ألغى بالهاتف']);

    $order->refresh();
    expect($order->status)->toBe(OrderStatus::Cancelled)
        ->and($order->cancel_reason)->toBe('الزبون ألغى بالهاتف')
        ->and($order->stock_restored_at)->not->toBeNull()
        ->and(variantOf($order)->stock)->toBe(5);

    expect(fn () => app(TransitionOrder::class)(owner(), $order, OrderStatus::Cancelled))->toThrow(AuthorizationException::class);
    expect(variantOf($order)->stock)->toBe(5);
});

test('cancelling an on_confirm order that was never confirmed restores nothing', function () {
    $order = placedOrder(StockDeductionMode::OnConfirm, stock: 5, qty: 2);

    app(TransitionOrder::class)(owner(), $order, OrderStatus::Cancelled, 'x');

    expect(variantOf($order)->stock)->toBe(5)
        ->and($order->refresh()->stock_restored_at)->toBeNull()
        ->and(StockMovement::query()->where('order_id', $order->id)->exists())->toBeFalse();
});

test('staff set the delivery fee when it is unknown; the total is recomputed and logged', function () {
    $this->actingAs(staffWith(), 'admin');
    $order = placedOrder(qty: 2, fee: null);
    expect($order->total)->toBe(100000);

    Livewire::test(ViewOrder::class, ['record' => $order->id])
        ->callAction('setDeliveryFee', ['delivery_fee' => 5000])
        ->assertHasNoActionErrors();

    $order->refresh();
    expect($order->delivery_fee)->toBe(5000)
        ->and($order->total)->toBe(105000)
        ->and($order->statusHistory()->sole()->to_status)->toBe(OrderStatus::New);

    $order->forceFill(['status' => OrderStatus::Completed, 'completed_at' => now()])->save();
    expect(fn () => app(SetDeliveryFee::class)(owner(), $order, 1000))->toThrow(IllegalOrderChange::class);
    expect(fn () => app(SetDeliveryFee::class)(owner(), placedOrder(), -1))->toThrow(InvalidArgumentException::class);
});

test('marking paid needs payments.update, which staff do not have by default', function () {
    $order = placedOrder();
    $this->actingAs(staffWith(), 'admin');

    Livewire::test(ViewOrder::class, ['record' => $order->id])->assertActionHidden('markPaid');
    expect(fn () => app(MarkOrderPaid::class)(staffWith(), $order))->toThrow(AuthorizationException::class);

    $cashier = staffWith(AdminPermission::PaymentsUpdate);
    $this->actingAs($cashier, 'admin');
    Livewire::test(ViewOrder::class, ['record' => $order->id])->callAction('markPaid');

    $order->refresh();
    expect($order->payment_status)->toBe(PaymentStatus::Paid)->and($order->paid_at)->not->toBeNull();
});

test('a cancelled order cannot be marked paid', function () {
    $order = placedOrder();
    app(TransitionOrder::class)(owner(), $order, OrderStatus::Cancelled, 'x');

    expect(fn () => app(MarkOrderPaid::class)(owner(), $order))->toThrow(IllegalOrderChange::class);
});

test('the order list filters by status, payment and governorate; staff without orders.view are refused', function () {
    $this->actingAs(staffWith(), 'admin');
    $new = placedOrder();
    $done = placedOrder();
    $done->forceFill(['status' => OrderStatus::Completed, 'payment_status' => PaymentStatus::Paid, 'paid_at' => now()])->save();

    Livewire::test(ListOrders::class)
        ->assertCanSeeTableRecords([$new, $done])
        ->filterTable('status', [OrderStatus::New->value])
        ->assertCanSeeTableRecords([$new])
        ->assertCanNotSeeTableRecords([$done])
        ->resetTableFilters()
        ->filterTable('payment_status', PaymentStatus::Paid->value)
        ->assertCanSeeTableRecords([$done])
        ->assertCanNotSeeTableRecords([$new]);

    $nobody = Admin::factory()->create();
    $this->actingAs($nobody, 'admin');
    $this->get(ViewOrder::getUrl(['record' => $new]))->assertForbidden();
    $this->get(route('filament.admin.orders.print', $new))->assertForbidden();
});

test('the order view and print page show the snapshot, not the live catalog', function () {
    $this->actingAs(staffWith(), 'admin');
    $order = placedOrder();
    $order->items()->update(['product_name_snapshot' => json_encode(['ar' => 'عطر اللقطة', 'en' => 'Snapshot Perfume'])]);
    variantOf($order)->product->update(['name' => ['ar' => 'اسم جديد', 'en' => 'Renamed']]);

    $this->get(ViewOrder::getUrl(['record' => $order]))->assertOk()->assertSee('عطر اللقطة')->assertDontSee('اسم جديد')->assertSee($order->number);
    $this->get(route('filament.admin.orders.print', $order))->assertOk()->assertSee('عطر اللقطة')->assertSee($order->shipping_phone);
});

test('customers are read-only and need customers.view', function () {
    $customer = User::factory()->create();
    Address::factory()->create(['user_id' => $customer->id]);

    $this->actingAs(staffWith(), 'admin');
    $this->get(ListCustomers::getUrl())->assertForbidden();

    $this->actingAs(staffWith(AdminPermission::CustomersView), 'admin');
    $this->get(ListCustomers::getUrl())->assertOk()->assertSee($customer->email);
    $this->get(ViewCustomer::getUrl(['record' => $customer]))->assertOk();
    expect(Route::has('filament.admin.resources.customers.edit'))->toBeFalse();
});

test('governorate delivery fees are edited with governorates.manage only', function () {
    $governorate = Governorate::factory()->create(['delivery_fee' => null]);

    $this->actingAs(staffWith(), 'admin');
    $this->get(ManageGovernorates::getUrl())->assertForbidden();

    $this->actingAs(staffWith(AdminPermission::GovernoratesManage), 'admin');
    Livewire::test(ManageGovernorates::class)
        ->callAction(TestAction::make('edit')->table($governorate), ['delivery_fee' => 6000])
        ->assertHasNoFormErrors()
        ->assertActionDoesNotExist(TestAction::make('delete')->table($governorate));

    expect($governorate->refresh()->delivery_fee)->toBe(6000);
});

test('a paid order cannot be cancelled, and cancelled orders never count as collected cash', function () {
    $order = placedOrder();
    app(TransitionOrder::class)(owner(), $order, OrderStatus::Confirmed);
    app(MarkOrderPaid::class)(owner(), $order);

    expect(fn () => app(TransitionOrder::class)(owner(), $order, OrderStatus::Cancelled, 'x'))->toThrow(IllegalOrderChange::class);
    expect($order->refresh()->status)->toBe(OrderStatus::Confirmed)->and(variantOf($order)->stock)->toBe(3);

    $this->actingAs(owner(), 'admin');
    Livewire::test(ViewOrder::class, ['record' => $order->id])->assertActionHidden('to_cancelled');
});

test('only the owner can unmark a paid order, with a mandatory reason kept in the history', function () {
    $order = placedOrder();
    app(TransitionOrder::class)(owner(), $order, OrderStatus::Confirmed);
    app(MarkOrderPaid::class)(owner(), $order);

    $cashier = staffWith(AdminPermission::PaymentsUpdate, AdminPermission::OrdersUpdate);
    $this->actingAs($cashier, 'admin');
    Livewire::test(ViewOrder::class, ['record' => $order->id])->assertActionHidden('unmarkPaid');
    expect(fn () => app(UnmarkOrderPaid::class)($cashier, $order, 'wrong order'))->toThrow(AuthorizationException::class);

    $owner = owner();
    $this->actingAs($owner, 'admin');
    Livewire::test(ViewOrder::class, ['record' => $order->id])
        ->callAction('unmarkPaid', ['reason' => ''])
        ->assertHasFormErrors(['reason' => 'required']);
    expect($order->refresh()->payment_status)->toBe(PaymentStatus::Paid);
    expect(fn () => app(UnmarkOrderPaid::class)($owner, $order, '   '))->toThrow(InvalidArgumentException::class);

    Livewire::test(ViewOrder::class, ['record' => $order->id])
        ->callAction('unmarkPaid', ['reason' => 'Marked the wrong order'])
        ->assertHasNoFormErrors();

    $order->refresh();
    $entry = $order->statusHistory()->reorder()->latest('id')->first();
    expect($order->payment_status)->toBe(PaymentStatus::Unpaid)
        ->and($order->paid_at)->toBeNull()
        ->and($entry->admin_id)->toBe($owner->id)
        ->and($entry->note)->toContain('Marked the wrong order');

    // Back to the normal rules: an unpaid order may be cancelled again.
    app(TransitionOrder::class)($owner, $order, OrderStatus::Cancelled, 'customer refused');
    expect($order->refresh()->status)->toBe(OrderStatus::Cancelled);
});
