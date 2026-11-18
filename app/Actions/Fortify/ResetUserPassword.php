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
        // session (AuthenticateSession on the web group). When the address was unproven until
        // now, whoever used the account before may not be its owner: the cart and the saved
        // addresses go (F6), cart first, then addresses, the checkout's lock order.
        DB::transaction(function () use ($user, $input): void {
            if ($user->email_verified_at === null) {
                $user->cart()->delete();
                $user->addresses()->delete();
            }

            $user->forceFill([
                'password' => $input['password'],
                'email_verified_at' => $user->email_verified_at ?? now(),
            ])->save();
        });
    }
}
