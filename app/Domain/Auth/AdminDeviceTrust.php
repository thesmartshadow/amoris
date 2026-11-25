<?php

namespace App\Domain\Auth;

use App\Models\Admin;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Support\Str;

/**
 * P10a (owner decision): "remember this device for 30 days" after a successful authenticator-code
 * sign-in, and the one revocation moment (`admins.devices_revoked_at`) that also ends sessions.
 *
 * The cookie holds the account id, a random device id, when it was issued and when it ends, signed
 * with an HMAC of the app key (and encrypted by EncryptCookies on top). It is valid only for the
 * same account, before it ends, issued after the account's last revocation, and while the account
 * still has an authenticator app. It skips the code step only: the password is always asked.
 * Revocation (Admin model): password change, authenticator set-up / removal / server reset, an
 * owner's "sign out all devices". A new browser or phone never has the cookie, so it always asks.
 */
final class AdminDeviceTrust
{
    public const string COOKIE = 'amoris_admin_device';

    public const int DAYS = 30;

    /** When this session signed in (unix seconds); sessions older than the revocation end. */
    public const string SESSION_KEY = 'admin_signed_in_at';

    public function remember(Admin $admin): void
    {
        $payload = base64_encode((string) json_encode([
            'a' => $admin->getKey(),
            'd' => Str::random(32),
            'i' => now()->getTimestamp(),
            'e' => now()->addDays(self::DAYS)->getTimestamp(),
        ]));

        Cookie::queue(Cookie::make(
            self::COOKIE,
            $payload.'.'.$this->sign($payload),
            self::DAYS * 24 * 60,
            '/', // Livewire's update endpoint is outside /admin and must receive it at sign-in
            null,
            config('session.secure'),
            true,
            false,
            'lax',
        ));
    }

    public function recognises(Admin $admin, Request $request): bool
    {
        $value = $request->cookie(self::COOKIE);

        if (! is_string($value) || substr_count($value, '.') !== 1 || ! $admin->hasMultiFactor()) {
            return false;
        }

        [$payload, $signature] = explode('.', $value);

        if (! hash_equals($this->sign($payload), $signature)) {
            return false;
        }

        $data = json_decode((string) base64_decode($payload, true), true);

        if (! is_array($data) || ! is_int($data['a'] ?? null) || ! is_int($data['i'] ?? null) || ! is_int($data['e'] ?? null)) {
            return false;
        }

        $revokedAt = $admin->devices_revoked_at?->getTimestamp();

        return $data['a'] === $admin->getKey()
            && $data['e'] > now()->getTimestamp()
            && ($revokedAt === null || $data['i'] >= $revokedAt);
    }

    /** Owner's "sign out all devices": remembered devices, "remember me" and other sessions end. */
    public function revokeEverywhere(Admin $admin): void
    {
        $admin->forceFill([
            'devices_revoked_at' => now(),
            'remember_token' => Str::random(60),
        ])->save();
        $this->keepCurrentSession($admin);
    }

    /** The admin who made the change in this browser keeps this session. */
    public function keepCurrentSession(Admin $admin): void
    {
        // no signed-in admin on the console or in a queue worker: nothing to keep
        if (auth('admin')->id() === $admin->getKey()) {
            session()->put(self::SESSION_KEY, now()->getTimestamp());
        }
    }

    public function stampSession(Request $request): void
    {
        if ($request->hasSession()) {
            $request->session()->put(self::SESSION_KEY, now()->getTimestamp());
        }
    }

    public function sessionRevoked(Admin $admin, Request $request): bool
    {
        if (! $request->hasSession()) {
            return false;
        }

        $stamp = $request->session()->get(self::SESSION_KEY);

        if (! is_int($stamp)) {
            // sessions from before this release: stamped on their first request
            $this->stampSession($request);

            return false;
        }

        return $admin->devices_revoked_at !== null && $stamp < $admin->devices_revoked_at->getTimestamp();
    }

    private function sign(string $payload): string
    {
        return hash_hmac('sha256', 'admin-device|'.$payload, (string) config('app.key'));
    }
}
