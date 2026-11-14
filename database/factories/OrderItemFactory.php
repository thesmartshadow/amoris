<?php

namespace Database\Factories;

use App\Enums\Gender;
use App\Models\Order;
use App\Models\OrderItem;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<OrderItem>
 */
class OrderItemFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $price = fake()->numberBetween(10, 200) * 1000;

        return [
            'order_id' => Order::factory(),
            'variant_id' => null,
            'product_id' => null,
            'product_name_snapshot' => ['ar' => 'عطر', 'en' => 'Perfume'],
            'brand_name_snapshot' => ['ar' => 'دار', 'en' => 'House'],
            'gender_snapshot' => Gender::Unisex,
            'size_ml' => 100,
            'sku' => 'SKU-SNAP',
            'unit_price' => $price,
            'compare_at_price' => null,
            'qty' => 1,
            'line_total' => $price,
        ];
    }
}
