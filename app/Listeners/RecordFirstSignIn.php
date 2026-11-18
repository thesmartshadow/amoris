<?php

namespace App\Listeners;

use App\Models\User;
use Illuminate\Auth\Events\Login;

/**
 * A customer signs in (form or remember-me): the first time is recorded once, so the 30-day
 * prune of unverified accounts never removes an account someone has used (P07 F1).
 */
final class RecordFirstSignIn
{
    public function handle(Login $event): void
    {
        if ($event->guard !== 'web' || ! $event->user instanceof User || $event->user->first_signed_in_at !== null) {
            return;
        }

        User::query()->whereKey($event->user->getKey())->whereNull('first_signed_in_at')
            ->toBase()->update(['first_signed_in_at' => now()]);
    }
}
