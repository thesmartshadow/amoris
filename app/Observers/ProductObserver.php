<?php

namespace App\Observers;

use App\Domain\Catalog\ProductSearchIndexer;
use App\Models\Product;

class ProductObserver
{
    public function __construct(private ProductSearchIndexer $indexer) {}

    public function saving(Product $product): void
    {
        if ($product->is_active && $product->published_at === null) {
            $product->published_at = now();
        }

        $product->search_text = $this->indexer->textFor($product);
    }
}
