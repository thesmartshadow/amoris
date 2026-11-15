<?php

namespace Database\Factories;

use App\Domain\Catalog\StockLedger;
use App\Enums\StockMovementReason;
use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * Variants are created with zero stock; withStock() books the opening stock through the ledger.
 *
 * @extends Factory<ProductVariant>
 */
class ProductVariantFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'product_id' => Product::factory(),
            'size_ml' => fake()->unique()->numberBetween(5, 500),
            'sku' => 'SKU-'.Str::upper(Str::random(10)),
            'price' => fake()->numberBetween(10, 300) * 1000,
            'compare_at_price' => null,
            'is_active' => true,
            'sort' => 0,
        ];
    }

    public function withStock(int $stock): static
    {
        return $this->afterCreating(function (ProductVariant $variant) use ($stock): void {
            app(StockLedger::class)->adjust($variant, $stock, StockMovementReason::Import, note: 'opening stock');
            $variant->refresh();
        });
    }

    /** compare_at_price above price by the given percentage. */
    public function discounted(int $percent = 20): static
    {
        return $this->state(fn (array $attributes) => [
            'compare_at_price' => (int) (round(((int) $attributes['price']) * 100 / (100 - $percent) / 1000) * 1000) + 1000,
        ]);
    }

    public function inactive(): static
    {
        return $this->state(fn () => ['is_active' => false]);
    }
}
