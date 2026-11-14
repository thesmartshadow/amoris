<?php

namespace App\Observers;

use App\Domain\Catalog\ProductSearchIndexer;
use App\Models\Brand;

class BrandObserver
{
    public function __construct(private ProductSearchIndexer $indexer) {}

    public function updated(Brand $brand): void
    {
        if ($brand->wasChanged('name')) {
            $this->indexer->reindexBrand($brand->id);
        }
    }
}
