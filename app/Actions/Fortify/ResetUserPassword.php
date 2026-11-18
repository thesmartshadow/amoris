<?php

namespace App\Actions\Fortify;

use App\Concerns\PasswordValidationRules;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Laravel\Fortify\Contracts\ResetsUserPasswords;

class ResetUserPassword implements ResetsUserPasswords
{
    use PasswordValidationRules;

    /**
     * Validate and reset the user's forgotten password.
     *
     * @param  array<string, string>  $input
     */
    public function reset(User $user, array $input): void
    {
        Validator::make($input, [
            'password' => $this->passwordRules(),
        ])->validate();

        // the emailed link proves the address (pre-account-takeover, P07 §12.4); Fortify then
        // rotates the remember-me token, and the new password hash signs out every other
        // session (AuthenticateSession on the web group). When the account's email was never
        // proven until now, whoever used it may not be its owner (F6, owner rule P08 step 0):
        // the cart goes, the saved addresses stay but lose the default and are flagged for
        // review, so checkout preselects none of them. Cart first, then addresses (the
        // checkout's lock order). An account proven once (an email change since) keeps all.
        DB::transaction(function () use ($user, $input): void {
            if (! $user->wasEverVerified()) {
                $user->cart()->delete();
                $user->addresses()->update(['is_default' => false, 'needs_review' => true]);
            }

            $user->forceFill([
                'password' => $input['password'],
                'email_verified_at' => $user->email_verified_at ?? now(),
            ])->save();
        });
    }
}
