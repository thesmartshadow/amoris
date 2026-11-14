<?php

use App\Http\Controllers\Dev\PhonePerfController;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Support\Facades\Route;

// Dev-only routes (P01d round 4). Required by routes/web.php only when APP_ENV=local.
// Phone telemetry from the night lab's ?debug=1 HUD: text/plain JSON (sendBeacon), no
// session cookie needed, so CSRF does not apply; rate-limited per IP.
Route::post('__dev/phone-perf', PhonePerfController::class)
    ->middleware('throttle:60,1')
    ->withoutMiddleware([PreventRequestForgery::class])
    ->name('dev.phone-perf');
