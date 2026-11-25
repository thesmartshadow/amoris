<?php

use Spatie\Backup\Notifications\Notifiable;
use Spatie\Backup\Notifications\Notifications\BackupHasFailedNotification;
use Spatie\Backup\Notifications\Notifications\BackupWasSuccessfulNotification;
use Spatie\Backup\Notifications\Notifications\CleanupHasFailedNotification;
use Spatie\Backup\Notifications\Notifications\CleanupWasSuccessfulNotification;
use Spatie\Backup\Notifications\Notifications\HealthyBackupWasFoundNotification;
use Spatie\Backup\Notifications\Notifications\UnhealthyBackupWasFoundNotification;
use Spatie\Backup\Tasks\Cleanup\Strategies\DefaultStrategy;
use Spatie\Backup\Tasks\Monitor\HealthChecks\MaximumAgeInDays;
use Spatie\Backup\Tasks\Monitor\HealthChecks\MaximumStorageInMegabytes;

/*
| P10a backups (spatie/laravel-backup, docs/RUNBOOK.md §Backups):
| - what: the PostgreSQL dump + storage/app (original uploads, conversions, the owner's share
|   image). Never .env, code, logs or caches (P09 S17).
| - where: BACKUP_DISKS — production `backups` (S3-compatible bucket off the server,
|   config/filesystems.php); `local` in development.
| - encrypted: AES-256 zip with BACKUP_ARCHIVE_PASSWORD (kept outside the server too).
| - when: nightly (routes/console.php); retention 14 daily, 8 weekly, 6 monthly.
| - alerts: failures, cleanup failures and an unhealthy (missing / older than a day / too big)
|   backup e-mail BACKUP_NOTIFY_EMAILS (else OPS_ALERT_EMAILS). Successes stay silent.
| - restore: php artisan amoris:backup-restore (tested in the restore drill).
*/

$alertTo = array_values(array_filter(array_map('trim', explode(',', (string) env('BACKUP_NOTIFY_EMAILS', (string) env('OPS_ALERT_EMAILS', ''))))));
$disks = array_values(array_filter(array_map('trim', explode(',', (string) env('BACKUP_DISKS', 'local')))));

return [

    'backup' => [
        // the folder in the bucket (no spaces)
        'name' => env('BACKUP_NAME', 'amoris'),

        'source' => [
            'files' => [
                'include' => [
                    storage_path('app'),
                ],
                'exclude' => [
                    storage_path('app/backup-temp'),
                    storage_path('app/private/livewire-tmp'),
                    // backups kept on the `local` disk (development) never go into the next one
                    storage_path('app/private/'.env('BACKUP_NAME', 'amoris')),
                ],
                'follow_links' => false,
                'ignore_unreadable_directories' => false,
                // archive paths start at storage/… (amoris:backup-restore puts them back there)
                'relative_path' => base_path(),
            ],

            'databases' => [
                env('DB_CONNECTION', 'pgsql'),
            ],
        ],

        'database_dump_compressor' => null,
        'database_dump_file_timestamp_format' => null,
        'database_dump_filename_base' => 'database',
        'database_dump_file_extension' => '',

        'destination' => [
            'compression_method' => ZipArchive::CM_DEFAULT,
            'compression_level' => 9,
            'filename_prefix' => 'amoris-',
            'disks' => $disks,
            'continue_on_failure' => false,
        ],

        'temporary_directory' => storage_path('app/backup-temp'),

        // AES-256 (`default`); a backup without the password cannot be read — keep it off the server
        'password' => env('BACKUP_ARCHIVE_PASSWORD'),
        'encryption' => 'default',

        // the archive is opened and checked after it is written
        'verify_backup' => true,

        // one more try after a minute (a short storage outage)
        'tries' => 2,
        'retry_delay' => 60,
    ],

    'notifications' => [
        'notifications' => [
            BackupHasFailedNotification::class => ['mail'],
            UnhealthyBackupWasFoundNotification::class => ['mail'],
            CleanupHasFailedNotification::class => ['mail'],
            BackupWasSuccessfulNotification::class => [],
            HealthyBackupWasFoundNotification::class => [],
            CleanupWasSuccessfulNotification::class => [],
        ],

        'notifiable' => Notifiable::class,

        'mail' => [
            'to' => $alertTo === [] ? 'ops@amoris.invalid' : $alertTo,

            'from' => [
                'address' => env('MAIL_FROM_ADDRESS', 'hello@example.com'),
                'name' => env('MAIL_FROM_NAME', 'Example'),
            ],
        ],

        'slack' => [
            'webhook_url' => '',
            'channel' => null,
            'username' => null,
            'icon' => null,
        ],

        'discord' => [
            'webhook_url' => '',
            'username' => '',
            'avatar_url' => '',
        ],

        'webhook' => [
            'url' => '',
        ],
    ],

    'log_channel' => null,

    // backup:monitor (daily): the newest backup is at most a day old and the bucket stays bounded
    'monitor_backups' => [
        [
            'name' => env('BACKUP_NAME', 'amoris'),
            'disks' => $disks,
            'health_checks' => [
                MaximumAgeInDays::class => 1,
                MaximumStorageInMegabytes::class => (int) env('BACKUP_MAX_STORAGE_MB', 50000),
            ],
        ],
    ],

    'cleanup' => [
        'strategy' => DefaultStrategy::class,

        // 14 daily, then 8 weekly, then 6 monthly; nothing older (the newest is never deleted)
        'default_strategy' => [
            'keep_all_backups_for_days' => 0,
            'keep_daily_backups_for_days' => 14,
            'keep_weekly_backups_for_weeks' => 8,
            'keep_monthly_backups_for_months' => 6,
            'keep_yearly_backups_for_years' => 0,
            'delete_oldest_backups_when_using_more_megabytes_than' => (int) env('BACKUP_MAX_STORAGE_MB', 50000),
        ],

        'tries' => 1,
        'retry_delay' => 0,
    ],

];
