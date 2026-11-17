<?php

namespace App\Actions\Account;

use App\Concerns\PasswordValidationRules;
use App\Models\User;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;

/**
 * The customer changes their password: the current one is required. Other devices are signed
 * out (their sessions no longer match the password hash).
 */
final class UpdatePassword
{
    use PasswordValidationRules;

    /**
     * @param  array<string, mixed>  $input
     */
    public function __invoke(User $user, array $input): void
    {
        /** @var array{current_password: string, password: string} $data */
        $data = Validator::make($input, [
            'current_password' => $this->currentPasswordRules(),
            'password' => $this->passwordRules(),
        ])->validateWithBag('password');

        $user->forceFill(['password' => $data['password']])->save();
        Auth::guard('web')->logoutOtherDevices($data['password']);
    }
}
