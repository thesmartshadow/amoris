<?php

namespace App\Domain\Catalog;

use App\Domain\Search\ArabicNormalizer;
use App\Models\Brand;
use App\Models\Product;
use App\Models\ProductVariant;

/**
 * Builds `products.search_text`: brand + product names in both languages, fragrance family,
 * notes and SKUs, normalized with ArabicNormalizer (the query is normalized the same way).
 */
final class ProductSearchIndexer
{
    public function textFor(Product $product): string
    {
        $brand = Brand::query()->find($product->brand_id);

        $parts = [
            ...array_values($brand?->getTranslations('name') ?? []),
            ...array_values($product->getTranslations('name')),
            ...array_values($product->getTranslations('fragrance_family')),
        ];

        foreach (Product::NOTE_TIERS as $tier) {
            foreach (['ar', 'en'] as $locale) {
                $parts = [...$parts, ...$product->notes($tier, $locale)];
            }
        }

        if ($product->exists) {
            $parts = [...$parts, ...ProductVariant::query()->where('product_id', $product->id)->orderBy('id')->pluck('sku')->all()];
        }

        return ArabicNormalizer::normalize(implode(' ', array_filter($parts, 'is_string')));
    }

    public function reindex(int $productId): void
    {
        $product = Product::query()->find($productId);

        if ($product !== null) {
            Product::query()->whereKey($productId)->update(['search_text' => $this->textFor($product)]);
        }
    }

    public function reindexBrand(int $brandId): void
    {
        Product::query()->where('brand_id', $brandId)->pluck('id')
            ->each(fn (int $productId) => $this->reindex($productId));
    }
}
