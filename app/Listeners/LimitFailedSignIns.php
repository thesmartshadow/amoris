<?php

namespace App\Listeners;

use App\Domain\Auth\AccountSignInLimit;
use Illuminate\Auth\Events\Failed;
use Illuminate\Auth\Events\Login;

/** P09: counts failed sign-ins per account (customers and admins), clears them on success. */
final class LimitFailedSignIns
{
    public function __construct(private AccountSignInLimit $limit) {}

    public function handleFailed(Failed $event): void
    {
        $email = $event->credentials['email'] ?? null;

        if (in_array($event->guard, ['web', 'admin'], true) && is_string($email) && $email !== '') {
            $this->limit->hit($event->guard, $email);
        }
    }

    public function handleLogin(Login $event): void
    {
        $email = $event->user->getAttribute('email');

        if (in_array($event->guard, ['web', 'admin'], true) && is_string($email)) {
            $this->limit->clear($event->guard, $email);
        }
    }
}
