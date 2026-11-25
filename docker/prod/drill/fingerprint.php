<?php

// P10a restore drill: one JSON fingerprint of a stack's data — rows and an MD5 of every table
// that has an id (in id order), SHA-256 of every file under storage/app, and whether the
// encrypted authenticator secret still decrypts (same APP_KEY). Source and restored must match.

use App\Models\Admin;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;

require '/var/www/html/vendor/autoload.php';
$app = require '/var/www/html/bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

$volatile = ['cache', 'cache_locks', 'jobs', 'job_batches', 'failed_jobs', 'sessions', 'migrations'];
$tables = collect(DB::select("select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name"))
    ->pluck('table_name')->reject(fn ($t) => in_array($t, $volatile, true));

$db = [];
foreach ($tables as $table) {
    $hasId = DB::scalar("select count(*) from information_schema.columns where table_schema = 'public' and table_name = ? and column_name = 'id'", [$table]) > 0;
    $db[$table] = [
        'rows' => (int) DB::scalar("select count(*) from \"{$table}\""),
        'md5' => $hasId ? DB::scalar("select md5(coalesce(string_agg(t::text, '|' order by t.id), '')) from \"{$table}\" t") : null,
    ];
}

$root = storage_path('app');
$files = [];
$it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS));
foreach ($it as $file) {
    $relative = substr($file->getPathname(), strlen($root) + 1);
    if (str_starts_with($relative, 'backup-temp/') || str_starts_with($relative, 'private/livewire-tmp/') || str_ends_with($relative, '.gitignore')) {
        continue;
    }
    $files[$relative] = hash_file('sha256', $file->getPathname());
}
ksort($files);

echo json_encode([
    'db' => $db,
    'files' => ['count' => count($files), 'sha256' => hash('sha256', json_encode($files))],
    'mfa_secret_decrypts' => Admin::query()->first()?->app_authentication_secret === 'JBSWY3DPEHPK3PXP',
], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), "\n";
