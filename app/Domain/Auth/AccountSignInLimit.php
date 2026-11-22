<?php

namespace App\Domain\Auth;

use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

/**
 * P09 (audit S5, Later P06 L3): failed sign-ins per account, across every IP address, for one
 * hour. Only failures count (Illuminate\Auth\Events\Failed, App\Listeners\LimitFailedSignIns), so
 * the real person signing in never uses the budget up; a successful sign-in clears it. The per-IP
 * limits stay in front of it (FortifyServiceProvider `login`, Filament's 5/min).
 *
 * Lock-out trade-off: anyone who knows an email can spend its budget. So one address adds at most
 * PER_ADDRESS failures to an account (locking a customer takes 7 addresses, an admin 4), the cap
 * lasts at most an hour, and it is cleared by a successful sign-in, a password reset (customers)
 * and a password set by an owner or the server (admins).
 */
final class AccountSignInLimit
{
    /** Failed sign-ins per account and hour: customers (web) and admins. */
    public const array MAX = ['web' => 20, 'admin' => 10];

    /** Failures one address can add to one account's count per hour. */
    public const int PER_ADDRESS = 3;

    public function tooMany(string $guard, string $email): bool
    {
        return RateLimiter::tooManyAttempts($this->key($guard, $email), self::MAX[$guard] ?? 10);
    }

    public function availableIn(string $guard, string $email): int
    {
        return max(1, RateLimiter::availableIn($this->key($guard, $email)));
    }

    public function hit(string $guard, string $email, ?string $address = null): void
    {
        if ($address !== null) {
            $from = $this->key($guard, $email).':'.sha1($address);

            if (RateLimiter::tooManyAttempts($from, self::PER_ADDRESS)) {
                return;
            }

            RateLimiter::hit($from, 3600);
        }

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
