<?php

namespace App\Models;

use App\Models\Concerns\HasStorefrontImages;
use App\Observers\BrandObserver;
use Carbon\CarbonImmutable;
use Database\Factories\BrandFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Spatie\MediaLibrary\HasMedia;
use Spatie\Translatable\HasTranslations;

/**
 * A perfume house. `is_house` marks the AMORIS own line (AMORIS Collection).
 *
 * @property int $id
 * @property array<string, string> $name
 * @property string $slug
 * @property bool $is_house
 * @property bool $is_active
 * @property int $sort
 * @property CarbonImmutable|null $created_at
 * @property CarbonImmutable|null $updated_at
 */
#[Fillable(['name', 'slug', 'is_house', 'is_active', 'sort'])]
#[ObservedBy(BrandObserver::class)]
class Brand extends Model implements HasMedia
{
    /** @use HasFactory<BrandFactory> */
    use HasFactory, HasStorefrontImages, HasTranslations;

    /** @var list<string> */
    public array $translatable = ['name'];

    /**
     * @return HasMany<Product, $this>
     */
    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }

    public function registerMediaCollections(): void
    {
        $this->addStorefrontImageCollection('logo', single: true);
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'is_house' => 'boolean',
            'is_active' => 'boolean',
            'sort' => 'integer',
        ];
    }
}
