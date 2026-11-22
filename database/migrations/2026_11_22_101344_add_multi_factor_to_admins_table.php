<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * P09: Filament app MFA (TOTP) for admin accounts. Secret and recovery codes are stored
     * encrypted by the model casts (recovery codes also hashed one by one). `mfa_required`:
     * an owner requires it for a staff account; owners always need it.
     */
    public function up(): void
    {
        Schema::table('admins', function (Blueprint $table) {
            $table->text('app_authentication_secret')->nullable()->after('password');
            $table->text('app_authentication_recovery_codes')->nullable()->after('app_authentication_secret');
            $table->boolean('mfa_required')->default(false)->after('is_active');
        });
    }

    public function down(): void
    {
        Schema::table('admins', function (Blueprint $table) {
            $table->dropColumn(['app_authentication_secret', 'app_authentication_recovery_codes', 'mfa_required']);
        });
    }
};
