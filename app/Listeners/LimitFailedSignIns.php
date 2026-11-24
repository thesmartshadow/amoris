<?php

namespace App\Listeners;

use App\Domain\Auth\AccountSignInLimit;
use App\Domain\Auth\AdminAuditLog;
use App\Enums\AdminAuditAction;
use App\Models\Admin;
use Illuminate\Auth\Events\Failed;
use Illuminate\Auth\Events\Login;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Support\Facades\Cache;

/** P09: counts failed sign-ins per account (customers and admins), clears them on success or a reset. */
final class LimitFailedSignIns
{
    public function __construct(private AccountSignInLimit $limit) {}

    public function handleFailed(Failed $event): void
    {
        $email = $event->credentials['email'] ?? null;

        if (in_array($event->guard, ['web', 'admin'], true) && is_string($email) && $email !== '') {
            $this->limit->hit($event->guard, $email, request()->ip());

            // re-audit R2 trade-off: an admin with an app is not capped account-wide at the password
            // step, so a spread-out password-guessing run is made visible instead — audited and
            // e-mailed to the owners once an hour while the account-wide count is at the cap
            // (`>=` + an atomic flag: concurrent hits and case variants of the email cannot skip it)
            if ($event->guard === 'admin' && $this->limit->attempts('admin', $email) >= AccountSignInLimit::MAX['admin']
                && Cache::add('signin-capped-notified:'.sha1(mb_strtolower(trim($email))), true, 3600)) {
                $admin = $event->user instanceof Admin
                    ? $event->user
                    : Admin::query()->whereRaw('lower(email) = ?', [mb_strtolower(trim($email))])->first();

                if ($admin !== null) {
                    $audit = app(AdminAuditLog::class);
                    $audit->record(null, $admin, AdminAuditAction::SignInFailuresCapped, ['failures' => $this->limit->attempts('admin', $email)]);
                    $audit->notifyOwners(AdminAuditAction::SignInFailuresCapped, $admin);
                }
            }
        }
    }

    /** A customer who reset the password by email is not kept out by strangers' failures. */
    public function handlePasswordReset(PasswordReset $event): void
    {
        $email = $event->user->getAttribute('email');

        if (is_string($email)) {
            $this->limit->clear('web', $email);
        }
    }

    public function handleLogin(Login $event): void
    {
        $email = $event->user->getAttribute('email');

        if (in_array($event->guard, ['web', 'admin'], true) && is_string($email)) {
            $this->limit->clear($event->guard, $email, request()->ip());
        }

        if ($event->guard === 'admin' && $event->user instanceof Admin) {
            $this->limit->clearCodes($event->user->id);
        }
    }
}
