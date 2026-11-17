<?php

namespace App\Observers;

use App\Domain\Catalog\ProductSearchIndexer;
use App\Models\ProductVariant;
use LogicException;

class ProductVariantObserver
{
    public function __construct(private ProductSearchIndexer $indexer) {}

    /**
     * New variants start at zero; opening stock is a ledger entry (StockLedger, reason import/admin_adjust).
     */
    public function creating(ProductVariant $variant): void
    {
        if ((int) ($variant->getAttributes()['stock'] ?? 0) !== 0) {
            throw new LogicException('Create variants with zero stock, then add stock through StockLedger.');
        }
    }

    public function updating(ProductVariant $variant): void
    {
        if ($variant->isDirty('stock')) {
            throw new LogicException('Stock changes go through App\Domain\Catalog\StockLedger.');
        }
    }

    public function saved(ProductVariant $variant): void
    {
        if ($variant->wasRecentlyCreated || $variant->wasChanged(['sku', 'size_ml', 'product_id'])) {
            $this->indexer->reindex($variant->product_id);

            if ($variant->wasChanged('product_id') && is_int($original = $variant->getOriginal('product_id'))) {
                $this->indexer->reindex($original);
            }
        }
    }

    public function deleted(ProductVariant $variant): void
    {
        $this->indexer->reindex($variant->product_id);
    }
}
