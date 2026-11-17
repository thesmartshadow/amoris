<?php

use App\Domain\Catalog\ProductSearchIndexer;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * P05 storefront catalog:
 * - `products.search_names`: brand + product names (both languages), normalized, " | "-separated —
 *   ranks exact and prefix name matches above trigram similarity (DOMAIN §5).
 * - a partial index on the visible set in listing order (newest first; out-of-stock last).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->text('search_names')->default('');
        });

        DB::statement('CREATE INDEX products_listing_visible ON products (in_stock DESC, published_at DESC, id DESC) WHERE is_active AND published_at IS NOT NULL AND price_from IS NOT NULL');
        DB::statement('CREATE INDEX products_price_visible ON products (price_from, id) WHERE is_active AND published_at IS NOT NULL AND price_from IS NOT NULL');

        $indexer = app(ProductSearchIndexer::class);
        DB::table('products')->orderBy('id')->pluck('id')->each(fn (int $id) => $indexer->reindex($id));
    }

    public function down(): void
    {
        DB::statement('DROP INDEX IF EXISTS products_price_visible');
        DB::statement('DROP INDEX IF EXISTS products_listing_visible');

        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn('search_names');
        });
    }
};
