<?php

namespace App\Observers;

use App\Domain\Catalog\ProductSearchIndexer;
use App\Models\Product;

class ProductObserver
{
    /** Attributes that feed search_text (brand and SKUs are reindexed by their own observers). */
    private const array INDEXED = ['brand_id', 'name', 'fragrance_family', 'notes_top', 'notes_heart', 'notes_base'];

    public function __construct(private ProductSearchIndexer $indexer) {}

    public function saving(Product $product): void
    {
        if ($product->is_active && $product->published_at === null) {
            $product->published_at = now();
        }

        if (! $product->exists || $product->isDirty(self::INDEXED)) {
            $product->search_text = $this->indexer->textFor($product);
            $product->search_names = $this->indexer->namesFor($product);
        }
    }
}
