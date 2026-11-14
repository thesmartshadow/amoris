<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('brands', function (Blueprint $table) {
            $table->id();
            $table->jsonb('name');
            $table->string('slug', 120)->unique();
            $table->boolean('is_house')->default(false);
            $table->boolean('is_active')->default(true);
            $table->integer('sort')->default(0);
            $table->timestampsTz();

            $table->index(['is_active', 'sort']);
        });

        Schema::create('categories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('parent_id')->nullable()->constrained('categories')->restrictOnDelete();
            $table->jsonb('name');
            $table->string('slug', 120)->unique();
            $table->boolean('is_active')->default(true);
            $table->integer('sort')->default(0);
            $table->timestampsTz();

            $table->index(['parent_id', 'sort']);
        });
        DB::statement('ALTER TABLE categories ADD CONSTRAINT categories_not_own_parent CHECK (parent_id IS NULL OR parent_id <> id)');

        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->foreignId('brand_id')->constrained()->restrictOnDelete();
            $table->jsonb('name');
            $table->string('slug', 160)->unique();
            $table->jsonb('description')->nullable();
            $table->string('gender', 10);
            $table->string('concentration', 10);
            $table->jsonb('fragrance_family')->nullable();
            $table->jsonb('notes_top')->nullable();
            $table->jsonb('notes_heart')->nullable();
            $table->jsonb('notes_base')->nullable();
            $table->boolean('is_active')->default(false);
            $table->boolean('is_exclusive')->default(false);
            $table->boolean('is_featured')->default(false);
            $table->boolean('is_bestseller')->default(false);
            $table->boolean('is_new')->default(false);
            $table->timestampTz('published_at')->nullable();
            $table->bigInteger('price_from')->nullable();
            $table->boolean('in_stock')->default(false);
            $table->text('search_text')->default('');
            $table->jsonb('seo_title')->nullable();
            $table->jsonb('seo_description')->nullable();
            $table->timestampsTz();

            $table->index('brand_id');
            $table->index(['is_active', 'published_at']);
            $table->index(['gender', 'is_active']);
            $table->index('price_from');
            $table->index('in_stock');
        });
        DB::statement("ALTER TABLE products ADD CONSTRAINT products_gender_valid CHECK (gender IN ('men', 'women', 'unisex'))");
        DB::statement("ALTER TABLE products ADD CONSTRAINT products_concentration_valid CHECK (concentration IN ('parfum', 'extrait', 'edp', 'edt', 'edc', 'oil', 'other'))");
        DB::statement("ALTER TABLE products ADD CONSTRAINT products_slug_latin CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')");
        DB::statement('ALTER TABLE products ADD CONSTRAINT products_price_from_non_negative CHECK (price_from IS NULL OR price_from >= 0)');
        foreach (['notes_top', 'notes_heart', 'notes_base'] as $column) {
            DB::statement("ALTER TABLE products ADD CONSTRAINT products_{$column}_object CHECK ({$column} IS NULL OR jsonb_typeof({$column}) = 'object')");
        }
        DB::statement('CREATE INDEX products_search_text_trgm ON products USING gin (search_text gin_trgm_ops)');

        Schema::create('product_variants', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->integer('size_ml');
            $table->string('sku', 64)->unique();
            $table->bigInteger('price');
            $table->bigInteger('compare_at_price')->nullable();
            $table->integer('stock')->default(0);
            $table->boolean('is_active')->default(true);
            $table->integer('sort')->default(0);
            $table->timestampsTz();

            $table->unique(['product_id', 'size_ml']);
            $table->index(['product_id', 'sort']);
        });
        DB::statement('ALTER TABLE product_variants ADD CONSTRAINT product_variants_size_positive CHECK (size_ml > 0)');
        DB::statement('ALTER TABLE product_variants ADD CONSTRAINT product_variants_price_non_negative CHECK (price >= 0)');
        DB::statement('ALTER TABLE product_variants ADD CONSTRAINT product_variants_compare_at_above_price CHECK (compare_at_price IS NULL OR compare_at_price > price)');
        DB::statement('ALTER TABLE product_variants ADD CONSTRAINT product_variants_stock_non_negative CHECK (stock >= 0)');

        // products.price_from / in_stock follow the variants in the same transaction, whatever the write path.
        DB::unprepared(<<<'SQL'
            CREATE OR REPLACE FUNCTION refresh_product_listing(p_product_id bigint) RETURNS void AS $$
            BEGIN
                UPDATE products SET
                    price_from = (SELECT MIN(v.price) FROM product_variants v WHERE v.product_id = p_product_id AND v.is_active),
                    in_stock = EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p_product_id AND v.is_active AND v.stock > 0)
                WHERE id = p_product_id;
            END;
            $$ LANGUAGE plpgsql;

            CREATE OR REPLACE FUNCTION product_variants_refresh_listing() RETURNS trigger AS $$
            BEGIN
                IF TG_OP IN ('UPDATE', 'DELETE') THEN
                    PERFORM refresh_product_listing(OLD.product_id);
                END IF;
                IF TG_OP IN ('INSERT', 'UPDATE') AND (TG_OP = 'INSERT' OR NEW.product_id <> OLD.product_id) THEN
                    PERFORM refresh_product_listing(NEW.product_id);
                END IF;
                RETURN NULL;
            END;
            $$ LANGUAGE plpgsql;

            CREATE TRIGGER product_variants_listing
                AFTER INSERT OR DELETE OR UPDATE OF price, stock, is_active, product_id ON product_variants
                FOR EACH ROW EXECUTE FUNCTION product_variants_refresh_listing();
            SQL);

        Schema::create('category_product', function (Blueprint $table) {
            $table->foreignId('category_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->primary(['category_id', 'product_id']);
            $table->index('product_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('category_product');
        Schema::dropIfExists('product_variants');
        DB::unprepared('DROP FUNCTION IF EXISTS product_variants_refresh_listing(); DROP FUNCTION IF EXISTS refresh_product_listing(bigint);');
        Schema::dropIfExists('products');
        Schema::dropIfExists('categories');
        Schema::dropIfExists('brands');
    }
};
