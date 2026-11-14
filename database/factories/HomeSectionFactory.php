<?php

namespace Database\Factories;

use App\Enums\HomeSectionType;
use App\Models\HomeSection;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<HomeSection>
 */
class HomeSectionFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'type' => HomeSectionType::CustomProducts,
            'title' => ['ar' => 'مختارات', 'en' => 'Picks'],
            'is_visible' => true,
            'sort' => 0,
            'settings' => [],
        ];
    }

    public function ofType(HomeSectionType $type): static
    {
        return $this->state(fn () => ['type' => $type, 'settings' => $type->defaultSettings()]);
    }
}
