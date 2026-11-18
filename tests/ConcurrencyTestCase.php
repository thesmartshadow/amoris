<?php

namespace Tests;

use Closure;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use PDO;
use RuntimeException;

/**
 * Real concurrency against PostgreSQL (P07): work is committed (no wrapping test transaction) on
 * a separate database, `amoris_test_concurrency`, so the main suite's data is never touched.
 * `parallel()` forks one PHP process per task; each opens its own connection, waits on a barrier
 * (an advisory lock the parent holds) and starts at the same moment.
 *
 * No RefreshDatabase (it would wrap everything in one transaction); tables are truncated between
 * tests, except `migrations` and `settings`.
 *
 * Run: `vendor/bin/pest tests/Concurrency` (not part of the default suite; its own CI step).
 */
abstract class ConcurrencyTestCase extends BaseTestCase
{
    private const string DATABASE = 'amoris_test_concurrency';

    private const int BARRIER = 707_707;

    private static bool $migrated = false;

    public function createApplication()
    {
        $app = parent::createApplication();
        self::ensureDatabase($app['config']->get('database.connections.pgsql'));
        $app['config']->set('database.connections.pgsql.database', self::DATABASE);

        return $app;
    }

    protected function setUp(): void
    {
        parent::setUp();

        if (DB::connection()->getDatabaseName() !== self::DATABASE) {
            throw new RuntimeException('Concurrency tests run only on '.self::DATABASE.'.');
        }

        if (! self::$migrated) {
            Artisan::call('migrate:fresh', ['--force' => true]);
            self::$migrated = true;
        }

        $this->wipe();
        DB::statement('CREATE TABLE IF NOT EXISTS concurrency_results (id serial primary key, task int not null, outcome text not null)');
        DB::table('concurrency_results')->delete();
        Notification::fake();
    }

    protected function tearDown(): void
    {
        $this->wipe();
        parent::tearDown();
    }

    /**
     * Run each task in its own process, all released together. A task returns a short outcome
     * string (or throws: the exception class is recorded).
     *
     * @param  list<Closure(): string>  $tasks
     * @return list<string> outcomes in task order
     */
    protected function parallel(array $tasks): array
    {
        DB::table('concurrency_results')->delete();
        $config = config('database.connections.pgsql');
        $gate = self::pdo($config, self::DATABASE);
        $gate->query('SELECT pg_advisory_lock('.self::BARRIER.')');

        // no inherited sockets: every child opens its own connections
        DB::disconnect();
        app('redis')->disconnect();

        $children = [];
        foreach ($tasks as $index => $task) {
            $pid = pcntl_fork();
            if ($pid === -1) {
                throw new RuntimeException('fork failed');
            }
            if ($pid === 0) {
                $this->runChild($index, $task);
            }
            $children[] = $pid;
        }

        // release once every child is waiting on the barrier
        $deadline = microtime(true) + 20;
        do {
            $waiting = (int) $gate->query('SELECT count(*) FROM pg_locks WHERE locktype = \'advisory\' AND objid = '.self::BARRIER.' AND NOT granted')->fetchColumn();
            usleep(20_000);
        } while ($waiting < count($tasks) && microtime(true) < $deadline);
        $gate->query('SELECT pg_advisory_unlock('.self::BARRIER.')');

        foreach ($children as $pid) {
            pcntl_waitpid($pid, $status);
        }
        $gate = null;

        DB::reconnect();

        return DB::table('concurrency_results')->orderBy('task')->pluck('outcome')->all();
    }

    private function runChild(int $index, Closure $task): never
    {
        DB::purge();
        app('redis')->purge();

        $outcome = 'not run';
        try {
            DB::select('SELECT pg_advisory_lock_shared('.self::BARRIER.')');
            DB::select('SELECT pg_advisory_unlock_shared('.self::BARRIER.')');
            $outcome = $task();
        } catch (\Throwable $e) {
            $outcome = 'threw '.class_basename($e).': '.mb_substr($e->getMessage(), 0, 120);
        } finally {
            DB::table('concurrency_results')->insert(['task' => $index, 'outcome' => $outcome]);
            DB::disconnect();
        }

        // no PHPUnit / Laravel shutdown handlers in the child (they would touch the parent's state)
        posix_kill(getmypid(), SIGKILL);
        exit(1);
    }

    private function wipe(): void
    {
        $tables = collect(DB::select("SELECT tablename FROM pg_tables WHERE schemaname = 'public'"))
            ->pluck('tablename')
            ->reject(fn (string $table) => in_array($table, ['migrations', 'settings'], true))
            ->map(fn (string $table) => '"'.$table.'"')
            ->implode(', ');

        if ($tables !== '') {
            DB::statement("TRUNCATE {$tables} RESTART IDENTITY CASCADE");
        }
    }

    /**
     * @param  array<string, mixed>  $config
     */
    private static function ensureDatabase(array $config): void
    {
        $pdo = self::pdo($config, (string) $config['database']);
        $exists = $pdo->query("SELECT 1 FROM pg_database WHERE datname = '".self::DATABASE."'")->fetchColumn();
        if ($exists === false) {
            $pdo->exec('CREATE DATABASE '.self::DATABASE);
        }
    }

    /**
     * @param  array<string, mixed>  $config
     */
    private static function pdo(array $config, string $database): PDO
    {
        return new PDO(
            "pgsql:host={$config['host']};port={$config['port']};dbname={$database}",
            (string) $config['username'],
            (string) $config['password'],
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION],
        );
    }
}
