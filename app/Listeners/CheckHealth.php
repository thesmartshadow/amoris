<?php

namespace App\Listeners;

use App\Domain\Ops\Heartbeat;
use Illuminate\Foundation\Events\DiagnosingHealth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redis;
use RuntimeException;

/**
 * P10a: what GET /up checks (Laravel answers 500 when this throws, details only in the log):
 * PostgreSQL answers, Redis answers, and — when HEALTH_REQUIRE_WORKERS=true (production) — the
 * scheduler and the queue worker left a recent heartbeat (Heartbeat).
 */
final class CheckHealth
{
    public function __construct(private Heartbeat $heartbeat) {}

    public function handle(DiagnosingHealth $event): void
    {
        DB::select('select 1');

        if (Redis::connection()->ping() === false) {
            throw new RuntimeException('Health: Redis does not answer.');
        }

        if (! config('amoris.monitoring.require_workers')) {
            return;
        }

        foreach ([Heartbeat::SCHEDULER, Heartbeat::QUEUE] as $which) {
            if ($this->heartbeat->stale($which)) {
                throw new RuntimeException("Health: no recent {$which} heartbeat (last ".($this->heartbeat->age($which) ?? 'never').' s ago).');
            }
        }
    }
}
