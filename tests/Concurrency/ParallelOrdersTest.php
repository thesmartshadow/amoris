<?php

use App\Actions\Orders\CancelOrder;
use App\Actions\Orders\PlaceOrder;
use App\Actions\Orders\TransitionOrder;
use App\Domain\Checkout\CheckoutQuotes;
use App\Enums\CancelPolicy;
use App\Enums\DeliveryFeeMode;
use App\Enums\OrderStatus;
use App\Enums\StockDeductionMode;
use App\Enums\StockMovementReason;
use App\Models\Admin;
use App\Models\Governorate;
use App\Models\Order;
use App\Models\ProductVariant;
use App\Models\StockMovement;
use App\Models\User;
use App\Settings\CommerceSettings;
use App\Settings\DeliverySettings;
use App\Settings\OrderSettings;
use Illuminate\Support\Str;

/*
 * Real parallel processes on PostgreSQL (DOMAIN §3 required test, P07 design §9 races 1–3, 12, 22).
 */

beforeEach(function () {
    setSettings(CommerceSettings::class, ['stock_deduction' => StockDeductionMode::OnPlace, 'max_qty_per_line' => 10]);
    setSettings(DeliverySettings::class, ['fee_mode' => DeliveryFeeMode::PerGovernorate, 'flat_fee' => null]);
    setSettings(OrderSettings::class, ['customer_cancel_until' => CancelPolicy::New, 'send_customer_email' => true]);
    $this->governorate = Governorate::factory()->create(['delivery_fee' => 5_000]);
});

/** Place for `$user` with the quote their page would show (computed before the race). */
function placeTask(User $user, Governorate $governorate, ?string $key = null): Closure
{
    $input = [
        'idempotency_key' => $key ?? (string) Str::uuid(),
        'recipient_name' => 'زبون',
        'phone' => '07701234567',
        'governorate_id' => $governorate->id,
        'area' => 'الحلة',
        'address_line' => 'شارع ٤٠',
        'quote' => app(CheckoutQuotes::class)->for($user)[$governorate->id],
    ];

    return function () use ($user, $input): string {
        $order = app(PlaceOrder::class)(User::query()->findOrFail($user->id), $input);

        return 'placed '.$order->number;
    };
}

function ledgerSum(ProductVariant $variant): int
{
    return (int) StockMovement::query()->where('variant_id', $variant->id)->sum('delta');
}

test('on_place: N customers race for the last unit → exactly one order, stock 0, one movement', function () {
    $last = onSale(50_000, 1);
    $openingMovements = ledgerSum($last);
    $tasks = [];
    foreach (range(1, 6) as $i) {
        $customer = User::factory()->create();
        cartWith($customer, [[$last, 1]]);
        $tasks[] = placeTask($customer, $this->governorate);
    }

    $outcomes = $this->parallel($tasks);

    expect(collect($outcomes)->filter(fn ($o) => str_starts_with($o, 'placed'))->count())->toBe(1, implode(' | ', $outcomes))
        ->and(collect($outcomes)->reject(fn ($o) => str_starts_with($o, 'placed'))->every(fn ($o) => str_contains($o, 'CheckoutRejected')))->toBeTrue()
        ->and(Order::query()->count())->toBe(1)
        ->and($last->fresh()->stock)->toBe(0)
        ->and(StockMovement::query()->where('reason', StockMovementReason::OrderPlaced)->count())->toBe(1)
        ->and(ledgerSum($last) - $openingMovements)->toBe(-1);
});

test('on_confirm: both orders are accepted, two confirmations race → one deducts, the other fails and stays new', function () {
    setSettings(CommerceSettings::class, ['stock_deduction' => StockDeductionMode::OnConfirm]);
    $last = onSale(50_000, 1);
    $a = User::factory()->create();
    $b = User::factory()->create();
    cartWith($a, [[$last, 1]]);
    cartWith($b, [[$last, 1]]);

    $placed = $this->parallel([placeTask($a, $this->governorate), placeTask($b, $this->governorate)]);
    expect(collect($placed)->every(fn ($o) => str_starts_with($o, 'placed')))->toBeTrue(implode(' | ', $placed))
        ->and($last->fresh()->stock)->toBe(1);

    $staff = Admin::factory()->owner()->create();
    $confirm = fn (Order $order) => function () use ($staff, $order): string {
        app(TransitionOrder::class)(Admin::query()->findOrFail($staff->id), Order::query()->findOrFail($order->id), OrderStatus::Confirmed);

        return 'confirmed';
    };
    $orders = Order::query()->orderBy('id')->get();

    $outcomes = $this->parallel([$confirm($orders[0]), $confirm($orders[1])]);

    expect(collect($outcomes)->filter(fn ($o) => $o === 'confirmed')->count())->toBe(1, implode(' | ', $outcomes))
        ->and(collect($outcomes)->first(fn ($o) => $o !== 'confirmed'))->toContain('InsufficientStock')
        ->and($last->fresh()->stock)->toBe(0)
        ->and(Order::query()->where('status', OrderStatus::Confirmed)->count())->toBe(1)
        ->and(Order::query()->where('status', OrderStatus::New)->whereNull('stock_deducted_at')->count())->toBe(1);
});

test('the same idempotency key submitted in parallel → one order, every request answers with it', function () {
    $variant = onSale(50_000, 5);
    $customer = User::factory()->create();
    cartWith($customer, [[$variant, 2]]);
    $key = (string) Str::uuid();
    $task = placeTask($customer, $this->governorate, $key);

    $outcomes = $this->parallel([$task, $task, $task, $task]);

    $order = Order::query()->sole();
    expect(collect($outcomes)->unique()->values()->all())->toBe(['placed '.$order->number], implode(' | ', $outcomes))
        ->and($order->idempotency_key)->toBe($key)
        ->and($variant->fresh()->stock)->toBe(3);
});

test('orders over the same products in opposite line order never deadlock', function () {
    $x = onSale(50_000, 50, 50);
    $y = onSale(60_000, 50, 100);
    $tasks = [];
    foreach (range(1, 8) as $i) {
        $customer = User::factory()->create();
        cartWith($customer, $i % 2 ? [[$x, 1], [$y, 1]] : [[$y, 1], [$x, 1]]);
        $tasks[] = placeTask($customer, $this->governorate);
    }

    $outcomes = $this->parallel($tasks);

    expect(collect($outcomes)->every(fn ($o) => str_starts_with($o, 'placed')))->toBeTrue(implode(' | ', $outcomes))
        ->and($x->fresh()->stock)->toBe(42)
        ->and($y->fresh()->stock)->toBe(42);
});

test('cancelling the same order twice in parallel restores stock once', function () {
    $variant = onSale(50_000, 5);
    $customer = User::factory()->create();
    cartWith($customer, [[$variant, 2]]);
    $this->parallel([placeTask($customer, $this->governorate)]);
    $order = Order::query()->sole();
    expect($variant->fresh()->stock)->toBe(3);

    $staff = Admin::factory()->owner()->create();
    $outcomes = $this->parallel([
        function () use ($customer, $order): string {
            app(CancelOrder::class)(User::query()->findOrFail($customer->id), Order::query()->findOrFail($order->id));

            return 'cancelled';
        },
        function () use ($staff, $order): string {
            app(TransitionOrder::class)(Admin::query()->findOrFail($staff->id), Order::query()->findOrFail($order->id), OrderStatus::Cancelled);

            return 'cancelled';
        },
    ]);

    expect(collect($outcomes)->filter(fn ($o) => $o === 'cancelled')->count())->toBe(1, implode(' | ', $outcomes))
        ->and($variant->fresh()->stock)->toBe(5)
        ->and(StockMovement::query()->where('reason', StockMovementReason::OrderCancelled)->count())->toBe(1);
});
