<?php

namespace App\Domain\Catalog\Import;

use App\Domain\Catalog\ProductSearchIndexer;
use App\Domain\Catalog\StockLedger;
use App\Enums\StockMovementReason;
use App\Models\Brand;
use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use LogicException;

/**
 * P10a: applies a CatalogImportPlanner plan that has no error. Each perfume is written in its own
 * transaction (brand, product, categories, sizes, opening stock through the stock ledger with
 * reason "import"); its photos are added after the commit (the media library copies the files;
 * originals stay private, conversions are queued). Ends with a full search reindex.
 *
 * @phpstan-import-type ProductPlan from CatalogImportPlanner
 */
final class CatalogImporter
{
    public function __construct(private StockLedger $ledger, private ProductSearchIndexer $indexer) {}

    /**
     * @param  list<ProductPlan>  $plans
     * @return int the number of perfumes reindexed
     */
    public function apply(array $plans, bool $updateStock, string $note): int
    {
        $brands = [];

        foreach ($plans as $plan) {
            $product = DB::transaction(function () use ($plan, $updateStock, $note, &$brands): Product {
                $brand = $plan['brand'] ?? $brands[$plan['brand_names']['en']] ?? $this->createBrand($plan['brand_names']);
                $brands[$plan['brand_names']['en']] = $brand;

                $product = $plan['product'] ?? new Product(['slug' => $plan['slug']]);
                $product->slug = $plan['slug'];
                $product->brand()->associate($brand);
                $product->fill($plan['attributes']);
                $product->save();

                if ($plan['categories'] !== null) {
                    $product->categories()->sync($plan['categories']);
                }

                foreach ($plan['sizes'] as $size) {
                    $this->saveSize($product, $size, $updateStock, $note);
                }

                return $product;
            });

            if ($plan['images'] !== []) {
                if ($plan['product'] !== null) {
                    $product->clearMediaCollection('gallery');
                }

                foreach ($plan['images'] as $path) {
                    $product->addMedia($path)->preservingOriginal()->toMediaCollection('gallery');
                }
            }
        }

        return $this->indexer->reindexAll();
    }

    /**
     * @param  array{row: int, sku: string, size_ml: int, price: int, compare_at_price: int|null, stock: int, variant: ProductVariant|null}  $size
     */
    private function saveSize(Product $product, array $size, bool $updateStock, string $note): void
    {
        $variant = $size['variant'];

        if ($variant === null) {
            // the variant observer refuses non-zero stock on create: opening stock goes through the ledger
            $variant = new ProductVariant([
                'size_ml' => $size['size_ml'],
                'sku' => $size['sku'],
                'price' => $size['price'],
                'compare_at_price' => $size['compare_at_price'],
                'is_active' => true,
                'sort' => 0,
            ]);
            $variant->product()->associate($product);
            $variant->save();

            if ($size['stock'] > 0) {
                $this->ledger->adjust($variant, $size['stock'], StockMovementReason::Import, note: $note);
            }

            return;
        }

        if ($variant->product_id !== $product->id) {
            throw new LogicException("SKU {$variant->sku} belongs to another product.");
        }

        $variant->fill(['price' => $size['price'], 'compare_at_price' => $size['compare_at_price']]);

        if ($variant->isDirty()) {
            $variant->save();
        }

        if ($updateStock && $variant->stock !== $size['stock']) {
            $this->ledger->setTo($variant, $size['stock'], StockMovementReason::Import, note: $note);
        }
    }

    /**
     * @param  array{ar: string, en: string}  $names
     */
    private function createBrand(array $names): Brand
    {
        $brand = new Brand;
        $brand->fill([
            'name' => $names,
            'slug' => Str::slug($names['en']) ?: Str::lower(Str::random(8)),
            'is_house' => false,
            'is_active' => true,
            'sort' => (int) Brand::query()->max('sort') + 1,
        ]);
        $brand->save();

        return $brand;
    }
}
