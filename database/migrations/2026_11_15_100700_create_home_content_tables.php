<?php

use App\Enums\HomeSectionType;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('home_sections', function (Blueprint $table) {
            $table->id();
            $table->string('type', 24);
            $table->jsonb('title')->nullable();
            $table->jsonb('subtitle')->nullable();
            $table->boolean('is_visible')->default(true);
            $table->integer('sort')->default(0);
            $table->jsonb('settings')->default('{}');
            $table->timestampsTz();

            $table->index(['is_visible', 'sort']);
        });

        $types = collect(HomeSectionType::cases())->map(fn (HomeSectionType $type) => "'{$type->value}'")->implode(', ');
        $scenes = collect(HomeSectionType::cases())->filter->isScene()->map(fn (HomeSectionType $type) => "'{$type->value}'")->implode(', ');
        DB::statement("ALTER TABLE home_sections ADD CONSTRAINT home_sections_type_valid CHECK (type IN ({$types}))");
        DB::statement("ALTER TABLE home_sections ADD CONSTRAINT home_sections_settings_object CHECK (jsonb_typeof(settings) = 'object')");
        // The night scenes share one canvas: each exists at most once.
        DB::statement("CREATE UNIQUE INDEX home_sections_one_per_scene ON home_sections (type) WHERE type IN ({$scenes})");

        Schema::create('home_section_product', function (Blueprint $table) {
            $table->foreignId('home_section_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->integer('sort')->default(0);
            $table->primary(['home_section_id', 'product_id']);
        });

        Schema::create('banners', function (Blueprint $table) {
            $table->id();
            $table->jsonb('title')->nullable();
            $table->jsonb('subtitle')->nullable();
            $table->jsonb('cta_label')->nullable();
            $table->string('cta_url', 500)->nullable();
            $table->boolean('is_active')->default(true);
            $table->integer('sort')->default(0);
            $table->timestampsTz();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('banners');
        Schema::dropIfExists('home_section_product');
        Schema::dropIfExists('home_sections');
    }
};
