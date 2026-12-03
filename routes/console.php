<?php

use App\Domain\Ops\Heartbeat;
use App\Jobs\QueueHeartbeat;
use App\Models\Cart;
use App\Models\User;
use App\Support\Preview;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Abandoned guest carts (30 days) and empty user carts; unverified accounts without orders (30 days).
Schedule::command('model:prune', ['--model' => [Cart::class, User::class]])->daily()->onOneServer()->withoutOverlapping();

// P09 (audit S9): failed jobs (their payloads may name a customer) kept a week; expired password
// reset tokens removed
Schedule::command('queue:prune-failed', ['--hours' => 168])->daily()->onOneServer();
Schedule::command('auth:clear-resets')->hourly()->onOneServer();

// P10a monitoring: heartbeats read by /up (HEALTH_REQUIRE_WORKERS) and the e-mail monitor
Schedule::call(fn () => app(Heartbeat::class)->beat(Heartbeat::SCHEDULER))->everyMinute()->name('heartbeat:scheduler')->onOneServer();
Schedule::job(new QueueHeartbeat)->everyMinute()->name('heartbeat:queue')->onOneServer();
Schedule::command('amoris:monitor')->everyFiveMinutes()->onOneServer()->withoutOverlapping();

if (Preview::enabled()) {
    // the client preview: demo data again every night at 04:00 Baghdad time; it has nothing to
    // back up (docs/PREVIEW-RENDER.md)
    Schedule::command('amoris:preview-reset', ['--force' => true])->dailyAt('04:00')->timezone((string) config('amoris.timezone'))->onOneServer()->withoutOverlapping();
} else {
    // P10a backups (config/backup.php): cleanup, then the encrypted DB + media backup, nightly in
    // Baghdad time; backup:monitor e-mails when the newest one is missing or older than a day
    Schedule::command('backup:clean')->dailyAt('03:00')->timezone((string) config('amoris.timezone'))->onOneServer();
    Schedule::command('backup:run')->dailyAt('03:30')->timezone((string) config('amoris.timezone'))->onOneServer()->withoutOverlapping();
    Schedule::command('backup:monitor')->dailyAt('09:00')->timezone((string) config('amoris.timezone'))->onOneServer();
}
