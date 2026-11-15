<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Backstop for App\Domain\Auth\ActiveOwnerGuard: an update or delete that takes away the last
 * active owner fails in the database too (seeders, tinker, any path that skips the Actions).
 * It cannot see concurrent uncommitted changes — the guard's row locks cover that race.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared(<<<'SQL'
            CREATE OR REPLACE FUNCTION admins_keep_active_owner() RETURNS trigger AS $$
            BEGIN
                IF OLD.role = 'owner' AND OLD.is_active
                   AND NOT EXISTS (SELECT 1 FROM admins WHERE role = 'owner' AND is_active) THEN
                    RAISE EXCEPTION 'the store must keep at least one active owner'
                        USING ERRCODE = 'check_violation';
                END IF;
                RETURN NULL;
            END;
            $$ LANGUAGE plpgsql;

            DROP TRIGGER IF EXISTS admins_keep_active_owner ON admins;
            CREATE TRIGGER admins_keep_active_owner
                AFTER UPDATE OF role, is_active OR DELETE ON admins
                FOR EACH ROW EXECUTE FUNCTION admins_keep_active_owner();
            SQL);
    }

    public function down(): void
    {
        DB::unprepared(<<<'SQL'
            DROP TRIGGER IF EXISTS admins_keep_active_owner ON admins;
            DROP FUNCTION IF EXISTS admins_keep_active_owner();
            SQL);
    }
};
