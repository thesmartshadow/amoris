<?php

namespace App\Console\Commands;

use App\Support\Preview;
use Database\Seeders\PreviewSeeder;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Redis;
use Throwable;

/**
 * Client preview only (Render, docs/PREVIEW-RENDER.md): wipes the database and starts again from
 * the demo data (PreviewSeeder). Runs when the container starts (every deploy and restart: the
 * filesystem is new then, so files and rows always match) and daily at 04:00 Baghdad time.
 * Uploaded images go with it, and Redis is emptied (sessions, cache, settings cache, queue), so
 * everyone signs in again. Refuses anything but the preview, production above all.
 */
#[Signature('amoris:preview-reset {--force : Do not ask for confirmation}')]
#[Description('Client preview: wipe the database and reload the demo data (never in production)')]
class ResetPreview extends Command
{
    public function handle(): int
    {
        if (app()->isProduction()) {
            $this->error('Refused: APP_ENV=production. The preview reset never runs in production.');

            return self::FAILURE;
        }

        if (! Preview::enabled()) {
            $this->error('Refused: AMORIS_PREVIEW is not on. This command only resets the client preview.');

            return self::FAILURE;
        }

        if (! $this->option('force') && ! $this->confirm('Wipe the database and reload the preview demo data?')) {
            return self::FAILURE;
        }

        foreach (['app/public', 'app/media', 'app/private'] as $directory) {
            File::ensureDirectoryExists(storage_path($directory));
            File::cleanDirectory(storage_path($directory));
        }

        $status = $this->call('migrate:fresh', ['--force' => true, '--seed' => true, '--seeder' => PreviewSeeder::class]);
        if ($status !== self::SUCCESS) {
            return $status;
        }

        // after the seed: nothing cached from the old data survives (sessions, settings, queue).
        // Best effort: a Key Value that refuses FLUSHDB must not stop the preview from starting.
        foreach (['default', 'cache'] as $connection) {
            try {
                Redis::connection($connection)->flushdb();
            } catch (Throwable $e) {
                $this->warn("Redis ({$connection}) not emptied: ".$e->getMessage());
            }
        }

        $this->info('Preview data reset.');

        return self::SUCCESS;
    }
}
