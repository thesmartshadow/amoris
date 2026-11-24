<?php

namespace App\Domain\Auth;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

/**
 * P09 (audit S5, Later P06 L3): failed sign-ins per account, for one hour, at two levels. Only
 * failures count (Illuminate\Auth\Events\Failed, App\Listeners\LimitFailedSignIns), so the real
 * person signing in never uses the budget up; a successful sign-in clears it. The per-IP request
 * limits stay in front (FortifyServiceProvider `login`, Filament's 5/min).
 *
 * - per account and address: an address is refused for that account after PER_ADDRESS_MAX
 *   failures (every failure counts, so one address can never keep guessing);
 * - per account, all addresses: refused after MAX failures, where one address adds at most
 *   PER_ADDRESS_COUNTED — anyone who knows an email can spend this budget, so locking a customer
 *   out takes 7 addresses (an admin 4), for an hour at most, and a password reset (customers) or
 *   a password set by an owner or the server command (admins) clears it.
 */
final class AccountSignInLimit
{
    /** Failed sign-ins per account and hour, all addresses: customers (web) and admins. */
    public const array MAX = ['web' => 20, 'admin' => 10];

    /** Failed sign-ins per account, address and hour before that address is refused. */
    public const array PER_ADDRESS_MAX = ['web' => 10, 'admin' => 5];

    /** Failures one address adds to the account-wide count. */
    public const int PER_ADDRESS_COUNTED = 3;

    /**
     * Wrong authenticator codes per admin account and hour before the code step is refused
     * (re-audit R1: the code step never fires Failed); owners are e-mailed at MFA_NOTIFY_AT.
     */
    public const int MFA_MAX = 10;

    public const int MFA_NOTIFY_AT = 5;

    /**
     * `$accountWide` false: only the per-address budget applies (re-audit R2: for an admin with an
     * authenticator app the code is the barrier, so strangers cannot lock the owner out by
     * spending the account-wide budget on wrong passwords).
     */
    public function tooMany(string $guard, string $email, ?string $address = null, bool $accountWide = true): bool
    {
        return ($accountWide && RateLimiter::tooManyAttempts($this->key($guard, $email), self::MAX[$guard] ?? 10))
            || ($address !== null && RateLimiter::tooManyAttempts($this->addressKey($guard, $email, $address), self::PER_ADDRESS_MAX[$guard] ?? 5));
    }

    /** A wrong code (or recovery code) at the authenticator step; returns the failures this hour. */
    public function codeFailed(int $adminId): int
    {
        RateLimiter::hit($this->codeKey($adminId), 3600);

        return RateLimiter::attempts($this->codeKey($adminId));
    }

    public function tooManyCodes(int $adminId): bool
    {
        return RateLimiter::tooManyAttempts($this->codeKey($adminId), self::MFA_MAX);
    }

    public function codesAvailableIn(int $adminId): int
    {
        return max(1, RateLimiter::availableIn($this->codeKey($adminId)));
    }

    public function clearCodes(int $adminId): void
    {
        RateLimiter::clear($this->codeKey($adminId));
    }

    public function availableIn(string $guard, string $email, ?string $address = null): int
    {
        return max(1, RateLimiter::availableIn($this->key($guard, $email)), $address !== null ? RateLimiter::availableIn($this->addressKey($guard, $email, $address)) : 0);
    }

    public function hit(string $guard, string $email, ?string $address = null): void
    {
        if ($address !== null) {
            $counted = RateLimiter::attempts($this->addressKey($guard, $email, $address)) < self::PER_ADDRESS_COUNTED;
            RateLimiter::hit($this->addressKey($guard, $email, $address), 3600);

            if (! $counted) {
                return;
            }
        }

        RateLimiter::hit($this->key($guard, $email), 3600);
    }

    /** Failed sign-ins counted for the account this hour (all addresses). */
    public function attempts(string $guard, string $email): int
    {
        return RateLimiter::attempts($this->key($guard, $email));
    }

    /**
     * True once per window for an account at its cap (the owners' alert); cleared with the count,
     * so a new run after a successful sign-in alerts again. Same key as the counter (same email
     * normalisation), atomic for concurrent failures.
     */
    public function firstCapAlert(string $guard, string $email): bool
    {
        return Cache::add($this->key($guard, $email).':alerted', true, 3600);
    }

    /** The email as every key here sees it (case, spaces, look-alike letters). */
    public static function canonical(string $email): string
    {
        return Str::transliterate(Str::lower(trim($email)));
    }

    /** Clears the account-wide count (the per-address ones expire within the hour). */
    public function clear(string $guard, string $email, ?string $address = null): void
    {
        RateLimiter::clear($this->key($guard, $email));
        Cache::forget($this->key($guard, $email).':alerted');

        if ($address !== null) {
            RateLimiter::clear($this->addressKey($guard, $email, $address));
        }
    }

    private function key(string $guard, string $email): string
    {
        return 'signin-account:'.$guard.':'.sha1(self::canonical($email));
    }

    private function addressKey(string $guard, string $email, string $address): string
    {
        return $this->key($guard, $email).':'.sha1(self::network($address));
    }

    private function codeKey(int $adminId): string
    {
        return 'signin-code:admin:'.$adminId;
    }

    /**
     * IPv6 clients usually hold a whole /64: one budget per /64, not per address (re-audit R2).
     * IPv4 carried in IPv6 (::ffff:a.b.c.d, ::a.b.c.d, NAT64 64:ff9b::/96) counts as its IPv4
     * address — those would otherwise all share one /64.
     */
    public static function network(string $address): string
    {
        if (filter_var($address, FILTER_VALIDATE_IP, FILTER_FLAG_IPV6) === false) {
            return $address;
        }

        $packed = inet_pton($address);

        if ($packed === false || strlen($packed) !== 16) {
            return $address;
        }

        $prefix = substr($packed, 0, 12);
        $carriesIpv4 = $prefix === str_repeat("\0", 10)."\xff\xff"
            || $prefix === str_repeat("\0", 12)
            || $prefix === "\x00\x64\xff\x9b".str_repeat("\0", 8);

        if ($carriesIpv4) {
            return (string) inet_ntop(substr($packed, 12));
        }

        return bin2hex(substr($packed, 0, 8)).'::/64';
    }
}
