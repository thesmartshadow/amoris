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
        Schema::create('governorates', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 40)->unique();
            $table->jsonb('name');
            $table->bigInteger('delivery_fee')->nullable();
            $table->boolean('is_active')->default(true);
            $table->integer('sort')->default(0);
            $table->timestampsTz();
        });
        DB::statement('ALTER TABLE governorates ADD CONSTRAINT governorates_fee_non_negative CHECK (delivery_fee IS NULL OR delivery_fee >= 0)');

        Schema::create('addresses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('label', 50)->nullable();
            $table->string('recipient_name', 120);
            $table->string('phone', 11);
            $table->foreignId('governorate_id')->constrained()->restrictOnDelete();
            $table->string('area', 120);
            $table->string('address_line', 500);
            $table->text('notes')->nullable();
            $table->boolean('is_default')->default(false);
            $table->timestampsTz();

            $table->index('user_id');
        });
        DB::statement("ALTER TABLE addresses ADD CONSTRAINT addresses_phone_format CHECK (phone ~ '".IraqiPhone::SQL_PATTERN."')");
        DB::statement('CREATE UNIQUE INDEX addresses_one_default_per_user ON addresses (user_id) WHERE is_default');
    }

    public function down(): void
    {
        Schema::dropIfExists('addresses');
        Schema::dropIfExists('governorates');
    }
};
