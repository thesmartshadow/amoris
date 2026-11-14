<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Append-only stock ledger: Σ delta per variant equals its current stock.
     */
    public function up(): void
    {
        Schema::create('stock_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('variant_id')->nullable()->constrained('product_variants')->nullOnDelete();
            $table->string('sku', 64);
            $table->integer('delta');
            $table->integer('stock_after');
            $table->string('reason', 20);
            $table->unsignedBigInteger('order_id')->nullable();
            $table->foreignId('admin_id')->nullable()->constrained('admins')->nullOnDelete();
            $table->text('note')->nullable();
            $table->timestampTz('created_at')->useCurrent();

            $table->index(['variant_id', 'created_at']);
            $table->index('order_id');
        });

        DB::statement('ALTER TABLE stock_movements ADD CONSTRAINT stock_movements_delta_non_zero CHECK (delta <> 0)');
        DB::statement('ALTER TABLE stock_movements ADD CONSTRAINT stock_movements_stock_after_non_negative CHECK (stock_after >= 0)');
        DB::statement("ALTER TABLE stock_movements ADD CONSTRAINT stock_movements_reason_valid CHECK (reason IN ('order_placed', 'order_confirmed', 'order_cancelled', 'admin_adjust', 'import'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('stock_movements');
    }
};
