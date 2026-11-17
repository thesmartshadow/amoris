<?php

namespace App\Domain\Storefront;

use App\Models\Product;
use App\Models\ProductVariant;
use App\Settings\CatalogSettings;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

/**
 * What the storefront may show, and how a product looks on a card. A product is visible when it is
 * active and published, its brand is active, and it has at least one active size (`price_from` is
 * kept by the product_variants trigger: null = no active size). Sold-out products follow
 * `catalog.show_out_of_stock`.
 *
 * @phpstan-type CardSize array{ml: int, price: int, compareAt: int|null, inStock: bool}
 * @phpstan-type Card array{id: int, slug: string, name: string, brand: string, house: bool, gender: string, concentration: string, sizes: list<CardSize>, inStock: bool, href: string, image: array{src: string, srcset: string}|null}
 */
final class StorefrontCatalog
{
    public function __construct(private CatalogSettings $catalog) {}

    /**
     * `$withSoldOut`: the product page answers direct links to a sold-out product even when the
     * owner hides sold-out products from listings and search (`catalog.show_out_of_stock` off).
     *
     * @return Builder<Product>
     */
    public function visible(bool $withSoldOut = false): Builder
    {
        return Product::query()
            ->where('products.is_active', true)
            ->whereNotNull('products.published_at')
            ->whereNotNull('products.price_from')
            ->whereHas('brand', fn (Builder $brand) => $brand->where('is_active', true))
            ->when(! $withSoldOut && ! $this->catalog->show_out_of_stock, fn (Builder $query) => $query->where('products.in_stock', true))
            ->with(['brand', 'variants' => fn ($variants) => $variants->where('is_active', true), 'media']);
    }

    /**
     * Listing order: sold-out last when the owner wants it (`catalog.out_of_stock_last`).
     *
     * @param  Builder<Product>  $query
     * @return Builder<Product>
     */
    public function ordered(Builder $query): Builder
    {
        return $query
            ->when($this->catalog->out_of_stock_last, fn (Builder $query) => $query->orderByDesc('products.in_stock'))
            ->orderByDesc('products.published_at')
            ->orderByDesc('products.id');
    }

    /**
     * @param  iterable<Product>  $products
     * @return list<Card>
     */
    public function cards(iterable $products, string $locale): array
    {
        return array_values(Collection::make($products)->map(fn (Product $product): array => $this->card($product, $locale))->all());
    }

    /**
     * @return Card
     */
    public function card(Product $product, string $locale): array
    {
        /** @var list<CardSize> $sizes */
        $sizes = $product->variants
            ->map(fn (ProductVariant $variant): array => [
                'ml' => $variant->size_ml,
                'price' => $variant->price,
                'compareAt' => $variant->isDiscounted() ? $variant->compare_at_price : null,
                'inStock' => $variant->stock > 0,
            ])
            ->values()
            ->all();

        return [
            'id' => $product->id,
            'slug' => $product->slug,
            'name' => (string) $product->getTranslation('name', $locale),
            'brand' => (string) $product->brand->getTranslation('name', 'en'),
            'house' => $product->brand->is_house,
            'gender' => $product->gender->value,
            'concentration' => (string) __('admin.enums.Concentration.'.$product->concentration->value, [], 'en'),
            'sizes' => $sizes,
            'inStock' => $product->in_stock,
            'href' => route('store.product', ['locale' => $locale, 'product' => $product->slug]),
            'image' => $this->image($product),
        ];
    }

    /**
     * The first gallery photo as responsive AVIF (never the original upload); null = the card draws
     * the house still or the placeholder bottle.
     *
     * @return array{src: string, srcset: string}|null
     */
    private function image(Product $product): ?array
    {
        $media = $product->getFirstMedia('gallery');

        if ($media === null || ! $media->hasGeneratedConversion('avif')) {
            return null;
        }

        return ['src' => $media->getUrl('avif'), 'srcset' => $media->getSrcset('avif')];
    }
}
