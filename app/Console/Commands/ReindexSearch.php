<?php

namespace App\Console\Commands;

use App\Domain\Catalog\ProductSearchIndexer;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

/**
 * P09: rebuild the storefront search columns (search_text, search_names) of every product. Run
 * after any bulk write that bypasses the models (the P10 product importer calls it at the end).
 */
#[Signature('amoris:search-reindex')]
#[Description('Rebuild the storefront search index of every product (after bulk/SQL writes)')]
class ReindexSearch extends Command
{
    public function handle(ProductSearchIndexer $indexer): int
    {
        $this->info('Reindexed '.$indexer->reindexAll().' products.');

        return self::SUCCESS;
    }
}
