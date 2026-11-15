<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('settings_audits', function (Blueprint $table) {
            $table->id();
            $table->string('group', 40);
            $table->string('name', 60);
            $table->jsonb('old_value')->nullable();
            $table->jsonb('new_value')->nullable();
            $table->foreignId('admin_id')->nullable()->constrained('admins')->nullOnDelete();
            $table->timestampTz('created_at')->useCurrent();

            $table->index(['group', 'name', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('settings_audits');
    }
};
