<?php

use App\Domain\Catalog\StockLedger;
use App\Enums\StockMovementReason;
use App\Models\Product;
use App\Models\ProductVariant;

it('starts a product without variants with no price and out of stock', function () {
    $product = Product::factory()->create();

    expect($product->refresh())->price_from->toBeNull()->in_stock->toBeFalse();
});

it('takes price_from from the cheapest active variant', function () {
    $product = Product::factory()->create();
    ProductVariant::factory()->for($product)->create(['price' => 90_000]);
    ProductVariant::factory()->for($product)->create(['price' => 45_000]);
    ProductVariant::factory()->for($product)->inactive()->create(['price' => 10_000]);

    expect($product->refresh()->price_from)->toBe(45_000);
});

it('follows a variant price change', function () {
    $variant = ProductVariant::factory()->create(['price' => 60_000]);

    $variant->update(['price' => 55_000]);

    expect($variant->product->refresh()->price_from)->toBe(55_000);
});

it('follows a variant being deactivated or deleted', function () {
    $product = Product::factory()->create();
    $cheap = ProductVariant::factory()->for($product)->withStock(1)->create(['price' => 30_000]);
    $dear = ProductVariant::factory()->for($product)->create(['price' => 80_000]);

    $cheap->update(['is_active' => false]);
    expect($product->refresh())->price_from->toBe(80_000)->in_stock->toBeFalse();

    $dear->delete();
    expect($product->refresh())->price_from->toBeNull();
});

it('is in stock while any active variant has stock', function () {
    $variant = ProductVariant::factory()->withStock(1)->create();
    $product = $variant->product;

    expect($product->refresh()->in_stock)->toBeTrue();

    app(StockLedger::class)->adjust($variant, -1, StockMovementReason::OrderPlaced);
    expect($product->refresh()->in_stock)->toBeFalse();

    app(StockLedger::class)->adjust($variant, 1, StockMovementReason::OrderCancelled);
    expect($product->refresh()->in_stock)->toBeTrue();
});

it('ignores stock on inactive variants', function () {
    $variant = ProductVariant::factory()->inactive()->withStock(5)->create();

    expect($variant->product->refresh()->in_stock)->toBeFalse();
});

it('rolls the listing fields back with a failed stock transaction', function () {
    $variant = ProductVariant::factory()->withStock(1)->create();

    rescue(fn () => DB::transaction(function () use ($variant): void {
        app(StockLedger::class)->adjust($variant, -1, StockMovementReason::OrderPlaced);

        throw new RuntimeException('placement failed later');
    }), report: false);

    expect($variant->product->refresh()->in_stock)->toBeTrue()
        ->and($variant->refresh()->stock)->toBe(1);
});
