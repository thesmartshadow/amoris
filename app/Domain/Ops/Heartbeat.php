<?php

namespace App\Domain\Ops;

use Illuminate\Support\Facades\Cache;

/**
 * P10a: the scheduler (every minute) and the queue worker (a job every minute) leave a
 * timestamp in the cache; /up fails when one is too old (CheckHealth), so the uptime monitor also
 * notices a stopped worker — which would otherwise silently stop e-mails, backups and alerts.
 */
final class Heartbeat
{
    public const string SCHEDULER = 'scheduler';

    public const string QUEUE = 'queue';

    /** @var array<string, int> seconds */
    public const array MAX_AGE = [self::SCHEDULER => 180, self::QUEUE => 900];

    public function beat(string $which): void
    {
        Cache::forever($this->key($which), now()->getTimestamp());
    }

    /** Seconds since the last beat, null when there was none. */
    public function age(string $which): ?int
    {
        $at = Cache::get($this->key($which));

        // the Redis store hands integers back as numeric strings
        return is_numeric($at) ? max(0, now()->getTimestamp() - (int) $at) : null;
    }

    public function stale(string $which): bool
    {
        $age = $this->age($which);

        return $age === null || $age > self::MAX_AGE[$which];
    }

    private function key(string $which): string
    {
        return 'amoris:heartbeat:'.$which;
    }
}
