<?php

namespace Database\Factories;

use App\Domain\Orders\RulesSnapshot;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\Order;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * Test orders only; real orders are placed by the PlaceOrder Action (P07).
 *
 * @extends Factory<Order>
 */
class OrderFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $subtotal = fake()->numberBetween(20, 400) * 1000;

        return [
            'number' => 'AM-'.now()->year.'-'.Str::padLeft((string) fake()->unique()->numberBetween(1, 999999), 6, '0'),
            'user_id' => User::factory(),
            'customer_name' => fn (array $attributes) => User::query()->whereKey($attributes['user_id'])->value('name') ?? fake()->name(),
            'customer_email' => fn (array $attributes) => User::query()->whereKey($attributes['user_id'])->value('email') ?? fake()->safeEmail(),
            'status' => OrderStatus::New,
            'payment_status' => PaymentStatus::Unpaid,
            'subtotal' => $subtotal,
            'discount_total' => 0,
            'delivery_fee' => null,
            'total' => $subtotal,
            'idempotency_key' => (string) Str::uuid(),
            'rules_snapshot' => fn () => RulesSnapshot::current(),
            'shipping_recipient_name' => fake()->name(),
            'shipping_phone' => '0782'.fake()->numerify('#######'),
            'shipping_governorate_id' => null,
            'shipping_governorate_name' => ['ar' => 'بغداد', 'en' => 'Baghdad'],
            'shipping_area' => fake()->streetName(),
            'shipping_address_line' => fake()->streetAddress(),
            'locale' => 'ar',
            'placed_at' => now(),
        ];
    }

    public function status(OrderStatus $status): static
    {
        return $this->state(fn () => ['status' => $status])->afterMaking(function (Order $order) use ($status): void {
            if ($status === OrderStatus::Cancelled) {
                $order->cancelled_at = now();
            }
        });
    }
}
