<?php

namespace App\Domain\Auth;

use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

/**
 * P09 (audit S5, Later P06 L3): failed sign-ins per account, across every IP address, for one
 * hour. Only failures count (Illuminate\Auth\Events\Failed, App\Listeners\LimitFailedSignIns), so
 * the real person signing in never uses the budget up; a successful sign-in clears it. The per-IP
 * limits stay in front of it (FortifyServiceProvider `login`, Filament's 5/min).
 */
final class AccountSignInLimit
{
    /** Failed sign-ins per account and hour: customers (web) and admins. */
    public const array MAX = ['web' => 20, 'admin' => 10];

    public function tooMany(string $guard, string $email): bool
    {
        return RateLimiter::tooManyAttempts($this->key($guard, $email), self::MAX[$guard] ?? 10);
    }

    public function availableIn(string $guard, string $email): int
    {
        return max(1, RateLimiter::availableIn($this->key($guard, $email)));
    }

    public function hit(string $guard, string $email): void
    {
        RateLimiter::hit($this->key($guard, $email), 3600);
    }

    public function clear(string $guard, string $email): void
    {
        RateLimiter::clear($this->key($guard, $email));
    }

    private function key(string $guard, string $email): string
    {
        return 'signin-account:'.$guard.':'.sha1(Str::transliterate(Str::lower(trim($email))));
    }
}
