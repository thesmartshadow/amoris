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
        Schema::table('users', function (Blueprint $table) {
            $table->string('phone', 11)->nullable()->after('email');
            $table->string('locale', 2)->default('ar')->after('phone');
        });

        DB::statement("ALTER TABLE users ADD CONSTRAINT users_phone_format CHECK (phone IS NULL OR phone ~ '".IraqiPhone::SQL_PATTERN."')");
        DB::statement("ALTER TABLE users ADD CONSTRAINT users_locale_supported CHECK (locale IN ('ar', 'en'))");
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['phone', 'locale']);
        });
    }
};
