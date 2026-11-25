<?php

namespace App\Console\Commands;

use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Contracts\Filesystem\Filesystem;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use Symfony\Component\Process\Process;
use ZipArchive;

/**
 * P10a disaster recovery: puts a spatie/laravel-backup archive (config/backup.php) back — the
 * PostgreSQL dump into this database and storage/app (uploads, conversions) into this storage.
 * Made for a fresh stack (restore drill, a new server): it refuses a database that already has
 * tables unless --wipe. Decrypts with BACKUP_ARCHIVE_PASSWORD; only `storage/app/…` and
 * `db-dumps/…` entries are extracted (no path tricks). docs/RUNBOOK.md §Restore.
 */
#[Signature('amoris:backup-restore
    {--disk= : Backup disk to read from (default: the first of BACKUP_DISKS)}
    {--file= : Archive path on that disk (default: the newest)}
    {--archive= : A local .zip file instead of a disk}
    {--wipe : Drop every table of the current database first}
    {--force : Do not ask for confirmation}')]
#[Description('Restore the database and storage/app from a backup archive (fresh stack / disaster recovery)')]
class RestoreBackup extends Command
{
    public function handle(): int
    {
        $work = storage_path('app/backup-temp/restore-'.now()->format('YmdHis').'-'.Str::lower(Str::random(6)));
        File::ensureDirectoryExists($work);

        try {
            $archive = $this->fetchArchive($work);
            $connection = DB::connection();
            $database = (string) $connection->getDatabaseName();
            $tables = $this->tableCount();

            $this->line("Archive:  {$archive['label']}");
            $this->line("Database: {$database} on ".config('database.connections.'.$connection->getName().'.host')." ({$tables} tables now)");

            if ($tables > 0 && ! $this->option('wipe')) {
                $this->error('The database is not empty. Restore into a fresh stack, or add --wipe to drop every table first.');

                return self::FAILURE;
            }

            if (! $this->option('force') && ! $this->confirm('Replace the database'.($tables > 0 ? ' (wiping it)' : '').' and storage/app with this backup?')) {
                return self::FAILURE;
            }

            $extracted = $this->extract($archive['path'], $work.'/extract');
            $dump = $this->singleDump($extracted);

            if ($tables > 0) {
                $this->wipe();
            }

            $this->restoreDatabase($dump);
            $files = $this->restoreFiles($extracted);

            $this->call('settings:clear-cache');
            $this->call('cache:clear');

            $this->info("Restored: database ({$this->tableCount()} tables) and {$files} files under storage/app.");
            $this->line('Next: php artisan amoris:search-reindex, then check the site (docs/RUNBOOK.md §Restore).');

            return self::SUCCESS;
        } catch (RuntimeException $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        } finally {
            File::deleteDirectory($work);
        }
    }

    /**
     * @return array{path: string, label: string}
     */
    private function fetchArchive(string $work): array
    {
        $local = $this->option('archive');

        if (is_string($local) && $local !== '') {
            if (! is_file($local)) {
                throw new RuntimeException("No file at {$local}.");
            }

            return ['path' => $local, 'label' => $local];
        }

        $diskName = $this->option('disk') ?: (config('backup.backup.destination.disks')[0] ?? 'local');
        /** @var Filesystem $disk */
        $disk = Storage::disk((string) $diskName);
        $file = $this->option('file');

        if (! is_string($file) || $file === '') {
            $candidates = collect($disk->files((string) config('backup.backup.name')))
                ->filter(fn (string $path): bool => str_ends_with($path, '.zip'))
                ->sortBy(fn (string $path): int => $disk->lastModified($path));

            $file = $candidates->last();

            if (! is_string($file)) {
                throw new RuntimeException("No backup archive on the [{$diskName}] disk.");
            }
        }

        $target = $work.'/archive.zip';
        $stream = $disk->readStream($file);

        if (! is_resource($stream)) {
            throw new RuntimeException("Cannot read {$file} from the [{$diskName}] disk.");
        }

        $out = fopen($target, 'wb');

        if ($out === false) {
            throw new RuntimeException("Cannot write {$target}.");
        }

        stream_copy_to_stream($stream, $out);
        fclose($out);
        fclose($stream);

        return ['path' => $target, 'label' => "{$diskName}:{$file} (".round(filesize($target) / 1024 / 1024, 1).' MB)'];
    }

    private function extract(string $archive, string $target): string
    {
        $zip = new ZipArchive;

        if ($zip->open($archive) !== true) {
            throw new RuntimeException('The archive cannot be opened (damaged or not a zip).');
        }

        $password = config('backup.backup.password');

        if (is_string($password) && $password !== '') {
            $zip->setPassword($password);
        }

        File::ensureDirectoryExists($target);

        for ($i = 0; $i < $zip->numFiles; $i++) {
            $name = (string) $zip->getNameIndex($i);

            if (str_ends_with($name, '/')) {
                continue;
            }

            if (str_contains($name, '..') || str_starts_with($name, '/') || ! (str_starts_with($name, 'storage/app/') || str_starts_with($name, 'db-dumps/'))) {
                throw new RuntimeException("Unexpected entry in the archive: {$name}");
            }

            // streamed (a large dump must not need its size in memory)
            $in = $zip->getStreamIndex($i);

            if ($in === false) {
                throw new RuntimeException('The archive cannot be read: wrong BACKUP_ARCHIVE_PASSWORD or a damaged file.');
            }

            File::ensureDirectoryExists(dirname($target.'/'.$name));
            $out = fopen($target.'/'.$name, 'wb');

            if ($out === false) {
                throw new RuntimeException("Cannot write {$target}/{$name}.");
            }

            $copied = stream_copy_to_stream($in, $out);
            fclose($out);
            fclose($in);

            $expected = $zip->statIndex($i)['size'] ?? null;

            if ($copied === false || ($expected !== null && $copied !== $expected)) {
                throw new RuntimeException("The archive cannot be read ({$name}): wrong BACKUP_ARCHIVE_PASSWORD or a damaged file.");
            }
        }

        $zip->close();

        return $target;
    }

    private function singleDump(string $extracted): string
    {
        $dumps = File::glob($extracted.'/db-dumps/*.sql');

        if (count($dumps) !== 1) {
            throw new RuntimeException('Expected one database dump in the archive, found '.count($dumps).'.');
        }

        return $dumps[0];
    }

    private function wipe(): void
    {
        $this->warn('Dropping every table (schema public)…');
        DB::unprepared('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    }

    private function restoreDatabase(string $dump): void
    {
        $config = DB::connection()->getConfig();

        $process = new Process(
            ['psql', '--quiet', '--no-psqlrc', '--set', 'ON_ERROR_STOP=1', '--single-transaction', '--host', (string) $config['host'], '--port', (string) $config['port'], '--username', (string) $config['username'], '--dbname', (string) $config['database'], '--file', $dump],
            null,
            ['PGPASSWORD' => (string) $config['password']],
            null,
            null,
        );
        $process->run();

        if (! $process->isSuccessful()) {
            throw new RuntimeException('psql failed: '.trim($process->getErrorOutput()));
        }

        DB::purge();
    }

    private function restoreFiles(string $extracted): int
    {
        $source = $extracted.'/storage/app';

        if (! is_dir($source)) {
            return 0;
        }

        File::copyDirectory($source, storage_path('app'));

        return count(File::allFiles($source));
    }

    private function tableCount(): int
    {
        return (int) DB::scalar("select count(*) from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'");
    }
}
