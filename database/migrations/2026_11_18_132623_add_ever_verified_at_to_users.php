<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * P08 step 0 (owner, from P07 F6): when the account's email was first proven (verification link
 * or a reset through the emailed link). Set once, never cleared — an email change un-verifies
 * `email_verified_at` but keeps this, so a later reset knows the account was its owner's.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->timestamp('ever_verified_at')->nullable()->after('email_verified_at');
        });

        DB::table('users')->whereNotNull('email_verified_at')->update(['ever_verified_at' => DB::raw('email_verified_at')]);
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('ever_verified_at');
        });
    }
};
