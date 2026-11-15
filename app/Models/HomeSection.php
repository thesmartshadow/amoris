<?php

namespace App\Models;

use App\Enums\HomeSectionType;
use Database\Factories\HomeSectionFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Spatie\Translatable\HasTranslations;
use stdClass;

/**
 * A home page block (spec §3 sections and the AMORIS Night scenes, DOMAIN.md §1).
 *
 * @property int $id
 * @property HomeSectionType $type
 * @property array<string, string>|null $title
 * @property array<string, string>|null $subtitle
 * @property bool $is_visible
 * @property int $sort
 * @property array<string, mixed> $settings
 */
#[Fillable(['type', 'title', 'subtitle', 'is_visible', 'sort', 'settings'])]
class HomeSection extends Model
{
    /** @use HasFactory<HomeSectionFactory> */
    use HasFactory, HasTranslations;

    /** @var list<string> */
    public array $translatable = ['title', 'subtitle'];

    /**
     * Hand-picked products, in the owner's order.
     *
     * @return BelongsToMany<Product, $this>
     */
    public function products(): BelongsToMany
    {
        return $this->belongsToMany(Product::class)->withPivot('sort')->orderByPivot('sort');
    }

    /**
     * Always stored as a JSON object (the column CHECK rejects arrays), even when empty.
     *
     * @return Attribute<array<string, mixed>, array<string, mixed>>
     */
    protected function settings(): Attribute
    {
        return Attribute::make(
            get: fn (?string $value): array => is_string($value) && is_array($decoded = json_decode($value, true)) ? $decoded : [],
            set: fn (?array $value): string => json_encode($value === null || $value === [] ? new stdClass : $value, JSON_THROW_ON_ERROR),
        );
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'type' => HomeSectionType::class,
            'is_visible' => 'boolean',
            'sort' => 'integer',
        ];
    }
}
