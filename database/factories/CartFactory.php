<?php

namespace Database\Factories;

use App\Models\Cart;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Cart>
 */
class CartFactory extends Factory
{
    /**
     * A guest cart by default.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => null,
            'session_token' => (string) Str::uuid(),
        ];
    }

    public function forUser(?User $user = null): static
    {
        return $this->state(fn () => ['user_id' => $user ?? User::factory(), 'session_token' => null]);
    }
}
