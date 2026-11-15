<?php

use App\Domain\Phone\IraqiPhone;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Order numbers come from a sequence, never max()+1. Gaps (rolled-back placements) are allowed.
        DB::statement('DROP SEQUENCE IF EXISTS order_number_seq');
        DB::statement('CREATE SEQUENCE order_number_seq START 1 NO CYCLE');

        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->string('number', 32)->unique();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('customer_name');
            $table->string('customer_email');
            $table->string('status', 12)->default('new');
            $table->string('payment_status', 8)->default('unpaid');
            $table->bigInteger('subtotal');
            $table->bigInteger('discount_total')->default(0);
            $table->bigInteger('delivery_fee')->nullable();
            $table->bigInteger('total');
            $table->char('currency', 3)->default('IQD');
            $table->uuid('idempotency_key')->unique();
            $table->timestampTz('stock_deducted_at')->nullable();
            $table->timestampTz('stock_restored_at')->nullable();
            $table->jsonb('rules_snapshot');
            $table->string('shipping_recipient_name', 120);
            $table->string('shipping_phone', 11);
            $table->foreignId('shipping_governorate_id')->nullable()->constrained('governorates')->nullOnDelete();
            $table->jsonb('shipping_governorate_name');
            $table->string('shipping_area', 120);
            $table->string('shipping_address_line', 500);
            $table->text('shipping_notes')->nullable();
            $table->text('customer_note')->nullable();
            $table->string('locale', 2);
            $table->timestampTz('placed_at');
            $table->timestampTz('confirmed_at')->nullable();
            $table->timestampTz('preparing_at')->nullable();
            $table->timestampTz('completed_at')->nullable();
            $table->timestampTz('cancelled_at')->nullable();
            $table->text('cancel_reason')->nullable();
            $table->timestampTz('paid_at')->nullable();
            $table->timestampsTz();

            $table->index(['user_id', 'placed_at']);
            $table->index(['status', 'placed_at']);
            $table->index('placed_at');
        });

        // Owned by the table so migrate:fresh (DROP TABLE … CASCADE) removes it too.
        DB::statement('ALTER SEQUENCE order_number_seq OWNED BY orders.id');

        foreach ([
            "orders_status_valid CHECK (status IN ('new', 'confirmed', 'preparing', 'completed', 'cancelled'))",
            "orders_payment_status_valid CHECK (payment_status IN ('unpaid', 'paid'))",
            'orders_subtotal_non_negative CHECK (subtotal >= 0)',
            'orders_discount_non_negative CHECK (discount_total >= 0)',
            'orders_delivery_fee_non_negative CHECK (delivery_fee IS NULL OR delivery_fee >= 0)',
            // discount_total is informational (savings vs compare_at); it is never subtracted.
            'orders_total_consistent CHECK (total = subtotal + COALESCE(delivery_fee, 0))',
            "orders_currency_iqd CHECK (currency = 'IQD')",
            'orders_restore_after_deduct CHECK (stock_restored_at IS NULL OR stock_deducted_at IS NOT NULL)',
            "orders_paid_has_paid_at CHECK ((payment_status = 'paid') = (paid_at IS NOT NULL))",
            "orders_cancelled_has_cancelled_at CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL))",
            "orders_shipping_phone_format CHECK (shipping_phone ~ '".IraqiPhone::SQL_PATTERN."')",
            "orders_locale_supported CHECK (locale IN ('ar', 'en'))",
            "orders_rules_snapshot_v1 CHECK (jsonb_typeof(rules_snapshot) = 'object' AND rules_snapshot->>'v' = '1')",
        ] as $constraint) {
            DB::statement("ALTER TABLE orders ADD CONSTRAINT {$constraint}");
        }

        Schema::create('order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('variant_id')->nullable()->constrained('product_variants')->nullOnDelete();
            $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
            $table->jsonb('product_name_snapshot');
            $table->jsonb('brand_name_snapshot');
            $table->string('gender_snapshot', 10);
            $table->integer('size_ml');
            $table->string('sku', 64);
            $table->bigInteger('unit_price');
            $table->bigInteger('compare_at_price')->nullable();
            $table->integer('qty');
            $table->bigInteger('line_total');
            $table->string('image_path_snapshot')->nullable();
            $table->timestampsTz();

            $table->index('order_id');
            $table->index('product_id');
        });
        DB::statement('ALTER TABLE order_items ADD CONSTRAINT order_items_qty_positive CHECK (qty > 0)');
        DB::statement('ALTER TABLE order_items ADD CONSTRAINT order_items_unit_price_non_negative CHECK (unit_price >= 0)');
        DB::statement('ALTER TABLE order_items ADD CONSTRAINT order_items_line_total CHECK (line_total = unit_price * qty)');

        Schema::table('stock_movements', function (Blueprint $table) {
            $table->foreign('order_id')->references('id')->on('orders')->nullOnDelete();
        });

        Schema::create('order_status_history', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->string('from_status', 12)->nullable();
            $table->string('to_status', 12);
            $table->foreignId('admin_id')->nullable()->constrained('admins')->nullOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->text('note')->nullable();
            $table->timestampTz('created_at')->useCurrent();

            $table->index(['order_id', 'created_at']);
        });
        DB::statement("ALTER TABLE order_status_history ADD CONSTRAINT order_status_history_to_valid CHECK (to_status IN ('new', 'confirmed', 'preparing', 'completed', 'cancelled'))");
        DB::statement("ALTER TABLE order_status_history ADD CONSTRAINT order_status_history_from_valid CHECK (from_status IS NULL OR from_status IN ('new', 'confirmed', 'preparing', 'completed', 'cancelled'))");

        // One placement / confirmation / cancellation movement per order line: a double deduction or
        // double restore is rejected by the database even if an Action's idempotency check fails.
        DB::statement('CREATE UNIQUE INDEX stock_movements_once_per_order_line ON stock_movements (order_id, variant_id, reason) WHERE order_id IS NOT NULL');
    }

    public function down(): void
    {
        DB::statement('DROP INDEX IF EXISTS stock_movements_once_per_order_line');
        Schema::dropIfExists('order_status_history');
        Schema::table('stock_movements', function (Blueprint $table) {
            $table->dropForeign(['order_id']);
        });
        Schema::dropIfExists('order_items');
        Schema::dropIfExists('orders');
        DB::statement('DROP SEQUENCE IF EXISTS order_number_seq');
    }
};
