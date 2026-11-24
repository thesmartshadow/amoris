<?php

namespace App\Domain\Catalog;

use App\Domain\Search\ArabicNormalizer;
use App\Models\Brand;
use App\Models\Product;
use App\Models\ProductVariant;

/**
 * Builds `products.search_text`: brand + product names in both languages, fragrance family,
 * notes, SKUs and sizes ("100ml 100 مل"), normalized with ArabicNormalizer (the query is
 * normalized the same way); and `products.search_names`: the brand and product names alone,
 * " | "-separated, for exact/prefix ranking.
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
            $variants = ProductVariant::query()->where('product_id', $product->id)->orderBy('id')->get(['sku', 'size_ml']);
            $parts = [...$parts, ...$variants->pluck('sku')->all()];

            foreach ($variants->pluck('size_ml')->unique() as $ml) {
                $parts = [...$parts, "{$ml}ml", "{$ml} مل"];
            }
        }

        return ArabicNormalizer::normalize(implode(' ', array_filter($parts, 'is_string')));
    }

    public function namesFor(Product $product): string
    {
        $brand = Brand::query()->find($product->brand_id);
        $names = [
            ...array_values($brand?->getTranslations('name') ?? []),
            ...array_values($product->getTranslations('name')),
        ];

        $names = array_unique(array_filter(array_map(
            fn (mixed $name): string => is_string($name) ? str_replace('|', ' ', ArabicNormalizer::normalize($name)) : '',
            $names,
        )));

        return implode(' | ', $names);
    }

    public function reindex(int $productId): void
    {
        $product = Product::query()->find($productId);

        if ($product !== null) {
            Product::query()->whereKey($productId)->update([
                'search_text' => $this->textFor($product),
                'search_names' => $this->namesFor($product),
            ]);
        }
    }

    public function reindexBrand(int $brandId): void
    {
        Product::query()->where('brand_id', $brandId)->pluck('id')
            ->each(fn (int $productId) => $this->reindex($productId));
    }

    /**
     * P09 (Later P02 review, P10 importer): rebuilds every product's search columns. The observers
     * keep them current for model saves; anything written through the query builder or SQL (bulk
     * updates, the product importer) must end with this — `php artisan amoris:search-reindex`.
     *
     * @return int products reindexed
     */
    public function reindexAll(): int
    {
        $count = 0;
        Product::query()->select('id')->chunkById(200, function ($products) use (&$count): void {
            foreach ($products as $product) {
                $this->reindex((int) $product->getKey());
                $count++;
            }
        });

        return $count;
    }
}
