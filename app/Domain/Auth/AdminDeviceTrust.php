<?php

namespace App\Domain\Auth;

use App\Models\Admin;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Support\Str;

/**
 * P10a (owner decision): "remember this device for 30 days" after a successful authenticator-code
 * sign-in, and the account's revocation counter (`admins.device_epoch`) that also ends sessions.
 *
 * The cookie holds the account id, the counter value it was issued under, a random device id and
 * its end, signed with an HMAC of the app key (and encrypted by EncryptCookies on top). It is valid
 * only for the same account, before it ends, while the counter is unchanged and while the account
 * still has an authenticator app. It skips the code step only: the password is always asked.
 * Every panel session records the counter at sign-in; a session whose value differs is ended.
 * The counter rises (Admin model) on a password change, an authenticator set-up / removal / server
 * reset and an owner's "sign out all devices" — and the "remember me" token is rotated with it.
 * A new browser or phone never has the cookie, so it always asks.
 */
final class AdminDeviceTrust
{
    public const string COOKIE = 'amoris_admin_device';

    public const int DAYS = 30;

    /** The account's counter value this session signed in under. */
    public const string SESSION_KEY = 'admin_device_epoch';

    public function remember(Admin $admin): void
    {
        $payload = base64_encode((string) json_encode([
            'a' => $admin->getKey(),
            'v' => (int) $admin->device_epoch,
            'd' => Str::random(32),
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

        if (! is_array($data) || ! is_int($data['a'] ?? null) || ! is_int($data['v'] ?? null) || ! is_int($data['e'] ?? null)) {
            return false;
        }

        return $data['a'] === $admin->getKey()
            && $data['v'] === (int) $admin->device_epoch
            && $data['e'] > now()->getTimestamp();
    }

    /** Owner's "sign out all devices": remembered devices, "remember me" and other sessions end. */
    public function revokeEverywhere(Admin $admin): void
    {
        $admin->revokeDevices();
        $admin->save();
    }

    /** The admin who made the change in this browser keeps this session. */
    public function keepCurrentSession(Admin $admin): void
    {
        // no signed-in admin on the console or in a queue worker: nothing to keep
        if (auth('admin')->id() === $admin->getKey()) {
            session()->put(self::SESSION_KEY, (int) $admin->device_epoch);
        }
    }

    public function stampSession(Admin $admin, Request $request): void
    {
        if ($request->hasSession()) {
            $request->session()->put(self::SESSION_KEY, (int) $admin->device_epoch);
        }
    }

    public function sessionRevoked(Admin $admin, Request $request): bool
    {
        if (! $request->hasSession()) {
            return false;
        }

        $epoch = $request->session()->get(self::SESSION_KEY);

        if (! is_int($epoch)) {
            // a session from before this release: kept only while the account was never revoked
            if ((int) $admin->device_epoch !== 0) {
                return true;
            }

            $this->stampSession($admin, $request);

            return false;
        }

        return $epoch !== (int) $admin->device_epoch;
    }

    private function sign(string $payload): string
    {
        return hash_hmac('sha256', 'admin-device|'.$payload, (string) config('app.key'));
    }
}
