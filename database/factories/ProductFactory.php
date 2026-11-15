<?php

namespace Database\Factories;

use App\Enums\Concentration;
use App\Enums\Gender;
use App\Models\Brand;
use App\Models\Product;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Product>
 */
class ProductFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $name = ucfirst(fake()->unique()->word().' '.fake()->word());

        return [
            'brand_id' => Brand::factory(),
            'name' => ['ar' => 'عطر '.$name, 'en' => $name],
            'slug' => Str::slug($name).'-'.fake()->unique()->numberBetween(1, 999999),
            'description' => ['ar' => 'وصف تجريبي.', 'en' => 'Sample description.'],
            'gender' => fake()->randomElement(Gender::cases()),
            'concentration' => Concentration::Edp,
            'is_active' => true,
        ];
    }

    public function draft(): static
    {
        return $this->state(fn () => ['is_active' => false]);
    }

    public function forGender(Gender $gender): static
    {
        return $this->state(fn () => ['gender' => $gender]);
    }

    /**
     * @param  array{ar: list<string>, en: list<string>}  $top
     * @param  array{ar: list<string>, en: list<string>}  $heart
     * @param  array{ar: list<string>, en: list<string>}  $base
     */
    public function withNotes(array $top, array $heart, array $base): static
    {
        return $this->state(fn () => ['notes_top' => $top, 'notes_heart' => $heart, 'notes_base' => $base]);
    }
}
