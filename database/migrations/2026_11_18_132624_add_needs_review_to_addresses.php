<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * P08 step 0 (owner, from P07 F6): an address saved while the account's email was never proven,
 * kept through the owner's first reset but flagged until the customer keeps, edits or chooses it
 * as the default. Checkout preselects nothing while one is flagged.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('addresses', function (Blueprint $table) {
            $table->boolean('needs_review')->default(false)->after('is_default');
        });
    }

    public function down(): void
    {
        Schema::table('addresses', function (Blueprint $table) {
            $table->dropColumn('needs_review');
        });
    }
};
