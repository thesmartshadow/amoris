<?php

namespace App\Models;

use App\Enums\Concentration;
use App\Enums\Gender;
use App\Models\Concerns\HasStorefrontImages;
use App\Observers\ProductObserver;
use Carbon\CarbonImmutable;
use Database\Factories\ProductFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;
use Spatie\MediaLibrary\HasMedia;
use Spatie\Translatable\HasTranslations;

/**
 * A perfume. Sizes, prices and stock live on ProductVariant. `price_from` and `in_stock` are
 * maintained by a database trigger on product_variants (same transaction, any write path);
 * `search_text` by the search indexer observers.
 *
 * @property int $id
 * @property int $brand_id
 * @property array<string, string> $name
 * @property string $slug
 * @property array<string, string>|null $description
 * @property Gender $gender
 * @property Concentration $concentration
 * @property array<string, string>|null $fragrance_family
 * @property array{ar?: list<string>, en?: list<string>}|null $notes_top
 * @property array{ar?: list<string>, en?: list<string>}|null $notes_heart
 * @property array{ar?: list<string>, en?: list<string>}|null $notes_base
 * @property bool $is_active
 * @property bool $is_exclusive
 * @property bool $is_featured
 * @property bool $is_bestseller
 * @property bool $is_new
 * @property CarbonImmutable|null $published_at
 * @property int|null $price_from
 * @property bool $in_stock
 * @property string $search_text
 * @property string $search_names
 * @property array<string, string>|null $seo_title
 * @property array<string, string>|null $seo_description
 * @property CarbonImmutable|null $created_at
 * @property CarbonImmutable|null $updated_at
 * @property-read Brand $brand
 */
#[Fillable([
    'brand_id', 'name', 'slug', 'description', 'gender', 'concentration', 'fragrance_family',
    'notes_top', 'notes_heart', 'notes_base', 'is_active', 'is_exclusive', 'is_featured',
    'is_bestseller', 'is_new', 'seo_title', 'seo_description',
])]
#[ObservedBy(ProductObserver::class)]
class Product extends Model implements HasMedia
{
    /** @use HasFactory<ProductFactory> */
    use HasFactory, HasStorefrontImages, HasTranslations;

    /** @var list<string> */
    public const array NOTE_TIERS = ['top', 'heart', 'base'];

    /** @var list<string> */
    public array $translatable = ['name', 'description', 'fragrance_family', 'seo_title', 'seo_description'];

    /**
     * @return BelongsTo<Brand, $this>
     */
    public function brand(): BelongsTo
    {
        return $this->belongsTo(Brand::class);
    }

    /**
     * @return HasMany<ProductVariant, $this>
     */
    public function variants(): HasMany
    {
        return $this->hasMany(ProductVariant::class)->orderBy('sort')->orderBy('size_ml');
    }

    /**
     * Every stock movement of every size of this product (the ledger keeps the SKU when a size is deleted).
     *
     * @return HasManyThrough<StockMovement, ProductVariant, $this>
     */
    public function stockMovements(): HasManyThrough
    {
        return $this->hasManyThrough(StockMovement::class, ProductVariant::class, 'product_id', 'variant_id');
    }

    /**
     * @return BelongsToMany<Category, $this>
     */
    public function categories(): BelongsToMany
    {
        return $this->belongsToMany(Category::class);
    }

    /**
     * The notes of one tier (top / heart / base) in one locale; empty when not filled.
     *
     * @return list<string>
     */
    public function notes(string $tier, string $locale): array
    {
        $notes = $this->getAttribute("notes_{$tier}");

        return is_array($notes) && is_array($notes[$locale] ?? null) ? array_values($notes[$locale]) : [];
    }

    public function registerMediaCollections(): void
    {
        $this->addStorefrontImageCollection('gallery');
        // The gender's ombré bottle render (transparent), used by the night scenes and cards.
        $this->addStorefrontImageCollection('render', single: true);
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'gender' => Gender::class,
            'concentration' => Concentration::class,
            'notes_top' => 'array',
            'notes_heart' => 'array',
            'notes_base' => 'array',
            'is_active' => 'boolean',
            'is_exclusive' => 'boolean',
            'is_featured' => 'boolean',
            'is_bestseller' => 'boolean',
            'is_new' => 'boolean',
            'published_at' => 'datetime',
            'price_from' => 'integer',
            'in_stock' => 'boolean',
        ];
    }
}
