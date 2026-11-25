<?php

namespace App\Domain\Auth;

use App\Enums\AdminAuditAction;
use App\Models\Admin;
use App\Notifications\AdminEnrolmentCodeNotice;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\RateLimiter;
use SensitiveParameter;
use Throwable;

/**
 * P10a (owner decision): binding an authenticator app to an admin account — the first time and
 * after any removal or server reset — needs a one-time code e-mailed to the account's own address.
 * A password alone never binds an app, so whoever learns a password first cannot enrol their own
 * phone and lock the owner out (the P09 "owner enrols first" race).
 *
 * One code per account at a time: 6 digits, 10 minutes, single use (consumed together with the
 * secret it unlocks, Admin::saveAppAuthenticationSecret refuses a secret without it), killed after
 * 5 wrong tries, at most one e-mail a minute and 5 an hour. Kept as an HMAC (app key + account id)
 * in the cache, never in plain text. Every e-mail and every wrong code is in the account log.
 */
final class MfaEnrolmentCode
{
    public const int TTL_MINUTES = 10;

    public const int MAX_ATTEMPTS = 5;

    public const int SENDS_PER_HOUR = 5;

    public const int RESEND_AFTER_SECONDS = 60;

    public function __construct(private AdminAuditLog $audit) {}

    /**
     * A new code for the account (replaces any earlier one); the plain code is returned once —
     * to the e-mail (send) or to the server console (amoris:admin-mfa-enrol-code).
     */
    public function issue(Admin $admin): string
    {
        $code = str_pad((string) random_int(0, 999_999), 6, '0', STR_PAD_LEFT);

        Cache::put($this->key($admin), [
            'hash' => $this->hash($admin, $code),
            'expires' => now()->addMinutes(self::TTL_MINUTES)->getTimestamp(),
            'attempts' => 0,
        ], now()->addMinutes(self::TTL_MINUTES));

        return $code;
    }

    /**
     * E-mails a new code to the account's own address.
     *
     * @return 'sent'|'throttled'|'failed'
     */
    public function send(Admin $admin): string
    {
        $minute = 'amoris:mfa-enrol-send-minute:'.$admin->getKey();
        $hour = 'amoris:mfa-enrol-send-hour:'.$admin->getKey();

        if (RateLimiter::tooManyAttempts($minute, 1) || RateLimiter::tooManyAttempts($hour, self::SENDS_PER_HOUR)) {
            return 'throttled';
        }

        RateLimiter::hit($minute, self::RESEND_AFTER_SECONDS);
        RateLimiter::hit($hour, 3600);

        $code = $this->issue($admin);

        try {
            // sent now, not queued: a stopped queue worker must not keep an owner out of the panel,
            // and the code never sits in a queue payload
            $admin->notifyNow((new AdminEnrolmentCodeNotice($code))->locale(app()->getLocale()));
        } catch (Throwable $e) {
            report($e);
            $this->forget($admin);

            return 'failed';
        }

        $this->audit->record($admin, $admin, AdminAuditAction::MfaEnrolmentCodeSent, ['via' => 'mail']);

        return 'sent';
    }

    /**
     * Opening the set-up window e-mails a code unless one is still valid (a stranger who opens the
     * window again cannot keep replacing the owner's code).
     *
     * @return 'sent'|'throttled'|'failed'|'valid'
     */
    public function sendUnlessValid(Admin $admin): string
    {
        return $this->current($admin) !== null ? 'valid' : $this->send($admin);
    }

    /** Checks a typed code without using it up; a wrong one counts towards the 5. */
    public function check(Admin $admin, #[SensitiveParameter] string $code): bool
    {
        return Cache::lock($this->key($admin).':lock', 5)->block(3, function () use ($admin, $code): bool {
            $current = $this->current($admin);

            if ($current === null) {
                return false;
            }

            if (hash_equals($current['hash'], $this->hash($admin, $code))) {
                return true;
            }

            $attempts = $current['attempts'] + 1;

            if ($attempts >= self::MAX_ATTEMPTS) {
                $this->forget($admin);
            } else {
                Cache::put($this->key($admin), [...$current, 'attempts' => $attempts], now()->setTimestamp($current['expires']));
            }

            $this->audit->record($admin, $admin, AdminAuditAction::MfaEnrolmentCodeFailed, ['attempts' => $attempts]);

            return false;
        });
    }

    /**
     * Uses the code up. Only after this does the account accept a new authenticator secret, and
     * only in this request (Admin::saveAppAuthenticationSecret).
     */
    public function consume(Admin $admin, #[SensitiveParameter] string $code): bool
    {
        $accepted = Cache::lock($this->key($admin).':lock', 5)->block(3, function () use ($admin, $code): bool {
            $current = $this->current($admin);

            if ($current === null || ! hash_equals($current['hash'], $this->hash($admin, $code))) {
                return false;
            }

            $this->forget($admin);

            return true;
        });

        if ($accepted) {
            $admin->acceptEnrolmentProof();
        }

        return $accepted;
    }

    public function forget(Admin $admin): void
    {
        Cache::forget($this->key($admin));
    }

    /**
     * @return array{hash: string, expires: int, attempts: int}|null
     */
    private function current(Admin $admin): ?array
    {
        $stored = Cache::get($this->key($admin));

        if (! is_array($stored) || ! is_string($stored['hash'] ?? null) || ! is_int($stored['expires'] ?? null) || ! is_int($stored['attempts'] ?? null)) {
            return null;
        }

        if ($stored['expires'] <= now()->getTimestamp() || $stored['attempts'] >= self::MAX_ATTEMPTS) {
            return null;
        }

        return ['hash' => $stored['hash'], 'expires' => $stored['expires'], 'attempts' => $stored['attempts']];
    }

    private function key(Admin $admin): string
    {
        return 'amoris:mfa-enrol-code:'.$admin->getKey();
    }

    private function hash(Admin $admin, #[SensitiveParameter] string $code): string
    {
        return hash_hmac('sha256', $admin->getKey().'|'.trim($code), (string) config('app.key'));
    }
}
