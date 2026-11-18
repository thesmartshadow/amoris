<?php

use App\Models\Cart;
use App\Models\User;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Abandoned guest carts (30 days) and empty user carts; unverified accounts without orders (30 days).
Schedule::command('model:prune', ['--model' => [Cart::class, User::class]])->daily()->onOneServer()->withoutOverlapping();
