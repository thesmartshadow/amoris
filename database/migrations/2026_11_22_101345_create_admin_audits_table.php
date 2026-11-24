<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * P09 (P03 audit I1): who changed which admin account, and how. Never secrets: no passwords,
     * no MFA secrets or codes — only which fields changed and the new non-secret values.
     */
    public function up(): void
    {
        Schema::create('admin_audits', function (Blueprint $table) {
            $table->id();
            $table->foreignId('actor_id')->nullable()->constrained('admins')->nullOnDelete();
            $table->foreignId('admin_id')->nullable()->constrained('admins')->nullOnDelete();
            // the account's email at the time (the row may be deleted later); null for the shared staff role
            $table->string('admin_email')->nullable();
            $table->string('action', 40);
            $table->jsonb('details')->nullable();
            $table->timestampTz('created_at')->useCurrent();

            $table->index(['admin_id', 'created_at']);
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('admin_audits');
    }
};
