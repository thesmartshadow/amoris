<?php

use App\Domain\Ops\Heartbeat;
use App\Jobs\QueueHeartbeat;
use App\Notifications\OpsAlert;
use Illuminate\Notifications\AnonymousNotifiable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Str;
use Spatie\Backup\Notifications\Notifications\BackupHasFailedNotification;
use Spatie\Backup\Notifications\Notifications\CleanupHasFailedNotification;
use Spatie\Backup\Notifications\Notifications\UnhealthyBackupWasFoundNotification;

// P10a: /up checks the database and Redis, and in production also the scheduler and queue
// heartbeats; amoris:monitor e-mails the ops address about failed jobs, disk and the queue.

beforeEach(fn () => config(['app.debug' => false]));

test('/up is green with the database and Redis answering', function () {
    $this->get('/up')->assertOk();
});

test('with workers required, /up fails until the scheduler and the queue worker beat, and again when they stop', function (string $store) {
    // production keeps the heartbeats in Redis, which hands integers back as strings
    config(['amoris.monitoring.require_workers' => true, 'cache.default' => $store, 'cache.prefix' => 'amoris-test-'.Str::random(6).'-']);
    $heartbeat = app(Heartbeat::class);

    $this->get('/up')->assertServerError();

    $heartbeat->beat(Heartbeat::SCHEDULER);
    $this->get('/up')->assertServerError();

    (new QueueHeartbeat)->handle($heartbeat);
    $this->get('/up')->assertOk();

    $this->travel(4)->minutes(); // the scheduler beats every minute: 3 minutes of silence is down
    $this->get('/up')->assertServerError();
})->with(['array', 'redis']);

function failJob(string $job): void
{
    DB::table('failed_jobs')->insert([
        'uuid' => (string) Str::uuid(),
        'connection' => 'redis',
        'queue' => 'default',
        'payload' => json_encode(['displayName' => $job, 'data' => ['secret' => 'customer@example.com']]),
        'exception' => 'boom',
        'failed_at' => now(),
    ]);
}

test('new failed jobs are reported once, by name only', function () {
    Notification::fake();
    config([
        'amoris.monitoring.alert_emails' => ['ops@amoris.test'],
        // only the failed-jobs check may speak here: the machine's real free space decided the
        // disk alert (a CI runner under 15 % free sent a second alert — P10a CI run 45610940134)
        'amoris.monitoring.disk_min_free_percent' => 0,
        'amoris.monitoring.disk_min_free_gb' => 0,
        'amoris.monitoring.queue_max_backlog' => PHP_INT_MAX,
    ]);

    failJob('App\Notifications\OrderPlacedNotice');
    failJob('App\Notifications\OrderPlacedNotice');
    $this->artisan('amoris:monitor')->assertSuccessful();

    Notification::assertSentOnDemand(OpsAlert::class, function (OpsAlert $alert, array $channels, AnonymousNotifiable $to): bool {
        return $alert->kind === 'failed_jobs'
            && $alert->values === ['count' => 2, 'jobs' => 'OrderPlacedNotice ×2']
            && $to->routes['mail'] === ['ops@amoris.test'];
    });

    $this->artisan('amoris:monitor')->assertSuccessful();
    Notification::assertSentOnDemandTimes(OpsAlert::class, 1);

    failJob('App\Jobs\Something');
    $this->artisan('amoris:monitor')->assertSuccessful();
    Notification::assertSentOnDemandTimes(OpsAlert::class, 2);
});

test('low disk and a stuck queue are reported at most once per period', function () {
    Notification::fake();
    config([
        'amoris.monitoring.alert_emails' => ['ops@amoris.test'],
        'amoris.monitoring.disk_min_free_percent' => 101, // always "low" here
        'amoris.monitoring.queue_max_backlog' => 10,
    ]);
    Queue::shouldReceive('size')->andReturn(25);

    $this->artisan('amoris:monitor')->assertSuccessful();
    $this->artisan('amoris:monitor')->assertSuccessful();

    Notification::assertSentOnDemandTimes(OpsAlert::class, 2); // one disk + one backlog
    Notification::assertSentOnDemand(OpsAlert::class, fn (OpsAlert $alert): bool => $alert->kind === 'backlog' && $alert->values === ['count' => 25]);

    $this->travel(61)->minutes();
    $this->artisan('amoris:monitor')->assertSuccessful();
    Notification::assertSentOnDemandTimes(OpsAlert::class, 3); // backlog again after an hour, disk not yet
});

test('without an ops address the monitor only logs', function () {
    Notification::fake();
    config(['amoris.monitoring.alert_emails' => [], 'amoris.monitoring.disk_min_free_percent' => 101]);

    $this->artisan('amoris:monitor')->assertSuccessful();
    Notification::assertNothingSent();
});

test('backups: data only, encrypted, off-server in production, 14 daily / 8 weekly / 6 monthly, failures alert', function () {
    $backup = config('backup');

    expect($backup['backup']['source']['files']['include'])->toBe([storage_path('app')])
        ->and($backup['backup']['source']['files']['exclude'])->toContain(storage_path('app/backup-temp'))
        ->and($backup['backup']['source']['databases'])->toBe(['pgsql'])
        ->and($backup['backup']['encryption'])->toBe('default')
        ->and($backup['backup']['verify_backup'])->toBeTrue()
        ->and($backup['cleanup']['default_strategy'])->toMatchArray([
            'keep_all_backups_for_days' => 0,
            'keep_daily_backups_for_days' => 14,
            'keep_weekly_backups_for_weeks' => 8,
            'keep_monthly_backups_for_months' => 6,
            'keep_yearly_backups_for_years' => 0,
        ])
        ->and(array_filter($backup['notifications']['notifications']))->toHaveKeys([
            BackupHasFailedNotification::class,
            UnhealthyBackupWasFoundNotification::class,
            CleanupHasFailedNotification::class,
        ])
        ->and(config('filesystems.disks.backups.driver'))->toBe('s3')
        ->and(config('database.connections.pgsql.dump.add_extra_option'))->toBe('--no-owner --no-privileges');
});
