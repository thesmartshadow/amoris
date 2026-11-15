<?php

namespace Database\Factories;

use App\Models\Governorate;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Governorate>
 */
class GovernorateFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $name = fake()->unique()->city();

        return [
            'slug' => 'gov-'.fake()->unique()->numberBetween(1, 99999),
            'name' => ['ar' => 'محافظة '.$name, 'en' => $name],
            'delivery_fee' => 5000,
            'is_active' => true,
            'sort' => 0,
        ];
    }

    public function feeByPhone(): static
    {
        return $this->state(fn () => ['delivery_fee' => null]);
    }
}
