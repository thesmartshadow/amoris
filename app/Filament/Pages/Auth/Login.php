<?php

namespace App\Filament\Pages\Auth;

use App\Domain\Auth\AccountSignInLimit;
use App\Domain\Auth\AdminAuditLog;
use App\Enums\AdminAuditAction;
use App\Models\Admin;
use DanHarrin\LivewireRateLimiting\Exceptions\TooManyRequestsException;
use Filament\Auth\Http\Responses\Contracts\LoginResponse;
use Filament\Auth\Pages\Login as BaseLogin;
use Illuminate\Validation\ValidationException;

/**
 * P09: Filament limits sign-in to 5 calls a minute per address; on top of it (AccountSignInLimit):
 * - the password step: the per-address budget per account, and the account-wide one only for
 *   accounts without an authenticator app (re-audit R2: for the others the code is the barrier,
 *   so strangers cannot lock the owner out with wrong passwords);
 * - the code step: every wrong code or recovery code is counted, audited, refused after 10 an hour,
 *   and the owners are e-mailed at the 5th (re-audit R1: Filament fires no Failed event there).
 */
class Login extends BaseLogin
{
    public function authenticate(): ?LoginResponse
    {
        $limit = app(AccountSignInLimit::class);
        $address = (string) request()->ip();
        $challenged = $this->getUserUndertakingMultiFactorAuthentication();

        // the password limits always apply to the submitted email, also while a code is pending
        // (the form may carry another account's email than the pending challenge)
        $email = $this->data['email'] ?? null;

        if (is_string($email) && $email !== '') {
            $enrolled = Admin::query()->where('email', $email)->first()?->hasMultiFactor() ?? false;

            if ($limit->tooMany('admin', $email, $address, accountWide: ! $enrolled)) {
                return $this->refuse($limit->availableIn('admin', $email, $address), $address);
            }
        }

        if ($challenged instanceof Admin && $limit->tooManyCodes($challenged->id)) {
            return $this->refuse($limit->codesAvailableIn($challenged->id), $address);
        }

        try {
            return parent::authenticate();
        } catch (ValidationException $e) {
            $codeRefused = collect(array_keys($e->errors()))->contains(fn (string $key): bool => str_starts_with($key, 'data.multiFactor'));

            if ($challenged instanceof Admin && $codeRefused) {
                $failures = $limit->codeFailed($challenged->id);
                $audit = app(AdminAuditLog::class);
                $audit->record(null, $challenged, AdminAuditAction::MfaChallengeFailed, ['failures' => $failures]);

                if ($failures === AccountSignInLimit::MFA_NOTIFY_AT) {
                    $audit->notifyOwners(AdminAuditAction::MfaChallengeFailed, $challenged);
                }
            }

            throw $e;
        }
    }

    private function refuse(int $seconds, string $address): null
    {
        $this->getRateLimitedNotification(new TooManyRequestsException(static::class, 'authenticate', $address, $seconds))?->send();

        return null;
    }
}
