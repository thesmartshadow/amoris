<?php

namespace App\Filament\Pages\Auth;

use App\Domain\Auth\AccountSignInLimit;
use DanHarrin\LivewireRateLimiting\Exceptions\TooManyRequestsException;
use Filament\Auth\Http\Responses\Contracts\LoginResponse;
use Filament\Auth\Pages\Login as BaseLogin;

/**
 * P09 (audit S5): Filament limits sign-in to 5 a minute per address; this adds the per-account
 * cap across all addresses (10 failed sign-ins an hour, AccountSignInLimit). The panel's own
 * "too many attempts" notice is shown; the password is not checked while the account is capped.
 */
class Login extends BaseLogin
{
    public function authenticate(): ?LoginResponse
    {
        $email = $this->data['email'] ?? null;
        $limit = app(AccountSignInLimit::class);

        $address = (string) request()->ip();

        if (is_string($email) && $email !== '' && $limit->tooMany('admin', $email, $address)) {
            $this->getRateLimitedNotification(new TooManyRequestsException(static::class, 'authenticate', $address, $limit->availableIn('admin', $email, $address)))?->send();

            return null;
        }

        return parent::authenticate();
    }
}
