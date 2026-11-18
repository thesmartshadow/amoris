<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * P07: the price a cart line was added at, so the cart can say "the price changed since you added
 * it". Display only: orders are always priced from product_variants under lock.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cart_items', function (Blueprint $table) {
            $table->bigInteger('price_seen')->nullable()->after('qty');
        });
        DB::statement('ALTER TABLE cart_items ADD CONSTRAINT cart_items_price_seen_non_negative CHECK (price_seen IS NULL OR price_seen >= 0)');
    }

    public function down(): void
    {
        Schema::table('cart_items', function (Blueprint $table) {
            $table->dropColumn('price_seen');
        });
    }
};
