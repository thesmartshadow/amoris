<?php

namespace App\Jobs;

use App\Domain\Ops\Heartbeat;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/** P10a: proves the queue worker runs (dispatched by the scheduler every minute). */
final class QueueHeartbeat implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public function handle(Heartbeat $heartbeat): void
    {
        $heartbeat->beat(Heartbeat::QUEUE);
    }
}
