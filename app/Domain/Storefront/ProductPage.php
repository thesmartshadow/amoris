<?php

namespace App\Domain\Storefront;

use App\Models\Product;
use App\Models\ProductVariant;
use App\Settings\CommerceSettings;
use App\Settings\SeoSettings;
use Spatie\MediaLibrary\MediaCollections\Models\Media;

/**
 * The product page payload (SPEC §5): gallery, sizes with their own price and stock, notes when
 * present, similar products and SEO (title/description fallbacks, canonical, JSON-LD Product with
 * one Offer per size + BreadcrumbList). Stock never leaves the server as a number: each size says
 * whether it is available and how many a visitor may add (`maxQty = min(stock, max_qty_per_line)`).
 *
 * @phpstan-import-type Card from StorefrontCatalog
 *
 * @phpstan-type Size array{id: int, ml: int, price: int, compareAt: int|null, inStock: bool, maxQty: int}
 * @phpstan-type Image array{avif: array{src: string, srcset: string}, webp: array{src: string, srcset: string}|null}
 */
final class ProductPage
{
    public function __construct(
        private StorefrontCatalog $catalog,
        private ProductListing $listing,
        private CommerceSettings $commerce,
        private SeoSettings $seo,
        private StructuredData $structuredData,
    ) {}

    public function find(string $slug): ?Product
    {
        return $this->catalog->visible(withSoldOut: true)->where('products.slug', $slug)->first();
    }

    /**
     * @return array<string, mixed>
     */
    public function props(Product $product, string $locale): array
    {
        $name = (string) $product->getTranslation('name', $locale);
        $brand = $product->brand;
        $brandName = (string) $brand->getTranslation('name', $locale);
        $description = $product->getTranslation('description', $locale, false);
        $family = $product->getTranslation('fragrance_family', $locale, false);
        $url = route('store.product', ['locale' => $locale, 'product' => $product->slug]);
        $sizes = $this->sizes($product);

        // read per language without fallback: the admin saves these as JSON even when empty, and
        // the translatable accessor returns a string (P10a-QA D-2)
        $title = $this->filled($product->getTranslation('seo_title', $locale, false)) ?? "{$name} — {$brandName}";
        $metaDescription = $this->filled($product->getTranslation('seo_description', $locale, false))
            ?? (is_string($description) && $description !== '' ? mb_strimwidth(trim((string) preg_replace('/\s+/u', ' ', $description)), 0, 158, '…') : null)
            ?? $this->localized($this->seo->default_description, $locale);

        $collection = route('store.collection', ['locale' => $locale, 'gender' => $product->gender->value]);
        $brandHref = route('store.brand', ['locale' => $locale, 'brand' => $brand->slug]);
        $breadcrumbs = [
            ['name' => (string) __('store.nav.home', [], $locale), 'href' => route('store.home', ['locale' => $locale])],
            ['name' => (string) __('store.collections.'.$product->gender->value, [], $locale), 'href' => $collection],
            ['name' => $brandName, 'href' => $brandHref],
            ['name' => $name, 'href' => $url],
        ];

        $images = $this->images($product);

        return [
            'product' => [
                'id' => $product->id,
                'slug' => $product->slug,
                'name' => $name,
                // `latin`: brands print in Latin caps like the packaging (cards, eyebrow, search)
                'brand' => ['name' => $brandName, 'latin' => (string) $brand->getTranslation('name', 'en'), 'href' => $brandHref, 'house' => $brand->is_house],
                'description' => is_string($description) && $description !== '' ? $description : null,
                'gender' => $product->gender->value,
                'concentration' => (string) __('admin.enums.Concentration.'.$product->concentration->value, [], 'en'),
                'concentrationName' => (string) __('admin.enums.Concentration.'.$product->concentration->value, [], $locale),
                'family' => is_string($family) && $family !== '' ? $family : null,
                'notes' => [
                    'top' => $product->notes('top', $locale),
                    'heart' => $product->notes('heart', $locale),
                    'base' => $product->notes('base', $locale),
                ],
                'sizes' => $sizes,
                'inStock' => $product->in_stock,
                'images' => $images,
            ],
            'similar' => $this->catalog->cards($this->listing->similar($product), $locale),
            'breadcrumbs' => $breadcrumbs,
            'seo' => [
                'title' => $title,
                'description' => $metaDescription,
                'canonical' => $url,
                // P09: the JPEG preview made for link previews (AVIF/WebP are poorly supported there)
                'image' => $this->shareImage($product) ?? $images[0]['webp']['src'] ?? $images[0]['avif']['src'] ?? null,
                'jsonLd' => $this->jsonLd($product, $name, $brandName, $metaDescription, $url, $sizes, $images, $breadcrumbs, $locale),
            ],
        ];
    }

    /**
     * @return list<Size>
     */
    private function sizes(Product $product): array
    {
        $cap = $this->commerce->max_qty_per_line;

        return array_values($product->variants
            ->map(fn (ProductVariant $variant): array => [
                'id' => $variant->id,
                'ml' => $variant->size_ml,
                'price' => $variant->price,
                'compareAt' => $variant->isDiscounted() ? $variant->compare_at_price : null,
                'inStock' => $variant->stock > 0,
                'maxQty' => max(0, min($variant->stock, $cap)),
            ])
            ->all());
    }

    /**
     * Responsive AVIF + WebP conversions only (never the original upload).
     *
     * @return list<Image>
     */
    private function images(Product $product): array
    {
        return array_values($product->getMedia('gallery')
            ->filter(fn (Media $media): bool => $media->hasGeneratedConversion('avif'))
            ->map(fn (Media $media): array => [
                'avif' => ['src' => $media->getUrl('avif'), 'srcset' => $media->getSrcset('avif')],
                'webp' => $media->hasGeneratedConversion('webp')
                    ? ['src' => $media->getUrl('webp'), 'srcset' => $media->getSrcset('webp')]
                    : null,
            ])
            ->all());
    }

    /**
     * @param  list<Size>  $sizes
     * @param  list<Image>  $images
     * @param  list<array{name: string, href: string}>  $breadcrumbs
     */
    private function jsonLd(Product $product, string $name, string $brand, ?string $description, string $url, array $sizes, array $images, array $breadcrumbs, string $locale): string
    {
        $seller = $this->structuredData->seller($locale);
        $skus = $product->variants->pluck('sku', 'id');
        $share = $this->shareImage($product);

        $graph = [
            '@context' => 'https://schema.org',
            '@graph' => [
                array_filter([
                    '@type' => 'Product',
                    'name' => $name,
                    'brand' => ['@type' => 'Brand', 'name' => $brand],
                    'description' => $description,
                    'image' => array_values(array_filter([$share, ...array_map(fn (array $image): string => $image['webp']['src'] ?? $image['avif']['src'], $images)])),
                    'url' => $url,
                    'offers' => array_map(fn (array $size): array => array_filter([
                        '@type' => 'Offer',
                        'name' => "{$size['ml']} ml",
                        'sku' => $skus[$size['id']] ?? null,
                        'price' => (string) $size['price'],
                        'priceCurrency' => 'IQD',
                        'availability' => $size['inStock'] ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
                        'itemCondition' => 'https://schema.org/NewCondition',
                        'url' => $url,
                        'seller' => $seller,
                    ], fn (mixed $value): bool => $value !== null), $sizes),
                ], fn (mixed $value): bool => $value !== null && $value !== []),
                [
                    '@type' => 'BreadcrumbList',
                    'itemListElement' => array_map(fn (array $crumb, int $i): array => [
                        '@type' => 'ListItem',
                        'position' => $i + 1,
                        'name' => $crumb['name'],
                        'item' => $crumb['href'],
                    ], $breadcrumbs, array_keys($breadcrumbs)),
                ],
            ],
        ];

        // inside <script>: `<` is hex-escaped so admin-entered text can never close the tag
        return json_encode($graph, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_THROW_ON_ERROR);
    }

    /** Absolute URL of the first photo's 1200×630 JPEG link preview, once it is generated. */
    private function shareImage(Product $product): ?string
    {
        $media = $product->getMedia('gallery')->first(fn (Media $media): bool => $media->hasGeneratedConversion('og'));

        return $media !== null ? url($media->getUrl('og')) : null;
    }

    /**
     * @param  array<string, string>|null  $values
     */
    private function localized(?array $values, string $locale): ?string
    {
        return $this->filled($values[$locale] ?? null);
    }

    private function filled(mixed $value): ?string
    {
        return is_string($value) && trim($value) !== '' ? trim($value) : null;
    }
}
