<?php

use App\Domain\Catalog\Exceptions\InsufficientStock;
use App\Domain\Catalog\StockLedger;
use App\Enums\StockMovementReason;
use App\Models\Admin;
use App\Models\Order;
use App\Models\ProductVariant;
use App\Models\StockMovement;

it('changes stock and appends a movement with the stock after the change', function () {
    $variant = ProductVariant::factory()->withStock(5)->create();
    $admin = Admin::factory()->create();

    $movement = app(StockLedger::class)->adjust($variant, -2, StockMovementReason::AdminAdjust, admin: $admin, note: 'damaged');

    expect($variant->refresh()->stock)->toBe(3)
        ->and($movement)
        ->delta->toBe(-2)
        ->stock_after->toBe(3)
        ->reason->toBe(StockMovementReason::AdminAdjust)
        ->admin_id->toBe($admin->id)
        ->sku->toBe($variant->sku);
});

it('links order movements to their order', function () {
    $variant = ProductVariant::factory()->withStock(2)->create();
    $order = Order::factory()->create();

    app(StockLedger::class)->adjust($variant, -1, StockMovementReason::OrderPlaced, order: $order);

    expect($order->stockMovements()->sole())->delta->toBe(-1);
});

it('rejects a change that would take stock below zero and writes nothing', function () {
    $variant = ProductVariant::factory()->withStock(1)->create();

    expect(fn () => app(StockLedger::class)->adjust($variant, -2, StockMovementReason::OrderPlaced))
        ->toThrow(InsufficientStock::class);

    expect($variant->refresh()->stock)->toBe(1)
        ->and($variant->stockMovements()->count())->toBe(1);
});

it('applies several lines all or nothing', function () {
    $plenty = ProductVariant::factory()->withStock(10)->create();
    $scarce = ProductVariant::factory()->withStock(1)->create();

    expect(fn () => app(StockLedger::class)->apply([$plenty->id => -3, $scarce->id => -2], StockMovementReason::OrderPlaced))
        ->toThrow(InsufficientStock::class);

    expect($plenty->refresh()->stock)->toBe(10)
        ->and($scarce->refresh()->stock)->toBe(1);
});

it('records the difference when setting an absolute count', function () {
    $variant = ProductVariant::factory()->withStock(7)->create();

    $movement = app(StockLedger::class)->setTo($variant, 4, StockMovementReason::AdminAdjust);

    expect($movement?->delta)->toBe(-3)
        ->and($variant->refresh()->stock)->toBe(4);
});

it('writes no movement when the absolute count is unchanged', function () {
    $variant = ProductVariant::factory()->withStock(4)->create();

    expect(app(StockLedger::class)->setTo($variant, 4, StockMovementReason::AdminAdjust))->toBeNull()
        ->and($variant->stockMovements()->count())->toBe(1);
});

it('refuses stock changes made through Eloquent', function () {
    $variant = ProductVariant::factory()->withStock(3)->create();
    $variant->stock = 99;

    expect(fn () => $variant->save())->toThrow(LogicException::class);
});

it('refuses variants created with stock outside the ledger', function () {
    expect(fn () => ProductVariant::factory()->create(['stock' => 5]))->toThrow(LogicException::class);
});

it('keeps the sum of movements equal to the stock of every variant', function () {
    $variants = ProductVariant::factory()->count(3)->withStock(6)->create();
    $ledger = app(StockLedger::class);
    $ledger->adjust($variants[0], -4, StockMovementReason::OrderPlaced);
    $ledger->adjust($variants[0], 4, StockMovementReason::OrderCancelled);
    $ledger->adjust($variants[1], -6, StockMovementReason::OrderPlaced);
    $ledger->setTo($variants[2], 2, StockMovementReason::AdminAdjust);

    foreach ($variants as $variant) {
        expect((int) StockMovement::query()->where('variant_id', $variant->id)->sum('delta'))->toBe($variant->refresh()->stock);
    }
});
