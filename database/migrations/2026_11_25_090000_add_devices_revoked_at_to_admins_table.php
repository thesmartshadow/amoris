<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * P10a: one moment after which every "remember this device" cookie and every panel session the
     * account had is void. Set on a password change, an authenticator change (set-up, removal,
     * server reset) and an owner's "sign out all devices".
     */
    public function up(): void
    {
        Schema::table('admins', function (Blueprint $table) {
            $table->timestamp('devices_revoked_at')->nullable()->after('mfa_required');
        });
    }

    public function down(): void
    {
        Schema::table('admins', function (Blueprint $table) {
            $table->dropColumn('devices_revoked_at');
        });
    }
};
