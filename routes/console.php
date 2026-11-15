<?php

use App\Models\Cart;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Abandoned guest carts (30 days) and empty user carts.
Schedule::command('model:prune', ['--model' => [Cart::class]])->daily()->onOneServer()->withoutOverlapping();
