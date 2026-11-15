<?php

namespace App\Filament\Resources\HomeSections\Pages;

use App\Actions\Content\SaveHomeSection;
use App\Domain\Content\InvalidHomeSection;
use App\Enums\HomeSectionType;
use App\Filament\Support\Panel;
use App\Models\HomeSection;
use Illuminate\Validation\ValidationException;

/**
 * Create and edit pages both save through SaveHomeSection; its rule errors land on the field.
 */
trait SavesHomeSection
{
    /**
     * @param  array<string, mixed>  $data
     */
    protected function saveSection(?HomeSection $section, array $data): HomeSection
    {
        $type = $data['type'] ?? $section?->type;
        $type = $type instanceof HomeSectionType ? $type : HomeSectionType::from((string) $type);
        $picks = is_array($data['product_ids'] ?? null) ? array_values(array_filter($data['product_ids'], is_numeric(...))) : [];

        try {
            return app(SaveHomeSection::class)(Panel::admin(), $section, [
                'type' => $type,
                'title' => is_array($data['title'] ?? null) ? $data['title'] : null,
                'subtitle' => is_array($data['subtitle'] ?? null) ? $data['subtitle'] : null,
                'is_visible' => (bool) ($data['is_visible'] ?? true),
                'sort' => $section !== null ? $section->sort : (int) HomeSection::query()->max('sort') + 1,
                'settings' => is_array($data['settings'] ?? null) ? $data['settings'] : [],
            ], array_map('intval', $picks));
        } catch (InvalidHomeSection $exception) {
            throw ValidationException::withMessages(['data.'.$exception->field => $exception->getMessage()]);
        }
    }
}
