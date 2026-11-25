<?php

namespace App\Console\Commands;

use App\Notifications\OpsAlert;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Queue;

/**
 * P10a (scheduled every 5 minutes): e-mails OPS_ALERT_EMAILS when background jobs failed since the
 * last check, when the disk runs low (DISK_ALERT_PERCENT / DISK_ALERT_GB, at most every 6 hours) or
 * when the queue backs up (QUEUE_ALERT_BACKLOG, at most hourly). Backups are watched by
 * backup:monitor, the site and the workers by the uptime monitor on /up (docs/RUNBOOK.md).
 */
#[Signature('amoris:monitor')]
#[Description('Alert about failed jobs, low disk space and a stuck queue')]
class MonitorOperations extends Command
{
    private const string FAILED_CURSOR = 'amoris:monitor:failed-jobs-cursor';

    public function handle(): int
    {
        $this->failedJobs();
        $this->disk();
        $this->backlog();

        return self::SUCCESS;
    }

    private function failedJobs(): void
    {
        $since = (int) Cache::get(self::FAILED_CURSOR, 0);
        $rows = DB::table('failed_jobs')->where('id', '>', $since)->orderBy('id')->get(['id', 'payload']);

        if ($rows->isEmpty()) {
            return;
        }

        Cache::forever(self::FAILED_CURSOR, (int) $rows->last()->id);

        $jobs = $rows->countBy(function (object $row): string {
            $payload = json_decode((string) $row->payload, true);

            return is_array($payload) && is_string($payload['displayName'] ?? null) ? class_basename($payload['displayName']) : 'unknown';
        })->map(fn (int $count, string $name): string => "{$name} ×{$count}")->implode(', ');

        $this->sendAlert('failed_jobs', ['count' => $rows->count(), 'jobs' => $jobs]);
    }

    private function disk(): void
    {
        $path = storage_path();
        $free = @disk_free_space($path);
        $total = @disk_total_space($path);

        if ($free === false || $total === false || $total <= 0) {
            return;
        }

        $percent = (int) floor($free / $total * 100);
        $gb = round($free / 1024 ** 3, 1);

        if ($percent >= config('amoris.monitoring.disk_min_free_percent') && $gb >= config('amoris.monitoring.disk_min_free_gb')) {
            return;
        }

        $this->alertAtMostEvery('disk', 6 * 3600, ['free' => (string) $gb, 'percent' => $percent]);
    }

    private function backlog(): void
    {
        $size = Queue::size();

        if ($size > config('amoris.monitoring.queue_max_backlog')) {
            $this->alertAtMostEvery('backlog', 3600, ['count' => $size]);
        }
    }

    /**
     * @param  'disk'|'backlog'  $kind
     * @param  array<string, string|int>  $values
     */
    private function alertAtMostEvery(string $kind, int $seconds, array $values): void
    {
        if (Cache::add("amoris:monitor:alerted:{$kind}", true, $seconds)) {
            $this->sendAlert($kind, $values);
        }
    }

    /**
     * @param  'failed_jobs'|'disk'|'backlog'  $kind
     * @param  array<string, string|int>  $values
     */
    private function sendAlert(string $kind, array $values): void
    {
        $emails = config('amoris.monitoring.alert_emails');
        $this->warn("ALERT {$kind}: ".json_encode($values));

        if (! is_array($emails) || $emails === []) {
            Log::warning("amoris:monitor {$kind} (no OPS_ALERT_EMAILS configured)", $values);

            return;
        }

        Notification::route('mail', $emails)->notifyNow((new OpsAlert($kind, $values))->locale((string) config('app.admin_locale', 'ar')));
    }
}
