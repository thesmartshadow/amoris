<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * P10a: the account's revocation value (a fresh random number each time). Every "remember this device" cookie and every panel
     * session carries the value it was made under; changing it voids them all at once (exact match,
     * no clock involved). Changed on a password change, an authenticator change (set-up, removal,
     * server reset) and an owner's "sign out all devices".
     */
    public function up(): void
    {
        Schema::table('admins', function (Blueprint $table) {
            $table->unsignedInteger('device_epoch')->default(0)->after('mfa_required');
        });
    }

    public function down(): void
    {
        Schema::table('admins', function (Blueprint $table) {
            $table->dropColumn('device_epoch');
        });
    }
};
