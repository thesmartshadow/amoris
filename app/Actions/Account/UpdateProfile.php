<?php

namespace App\Actions\Account;

use App\Concerns\ProfileValidationRules;
use App\Models\User;
use App\Rules\IraqiMobile;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

/**
 * The customer edits their own name, email and phone (SPEC §6). A new email address must be
 * confirmed again (a fresh verification email is sent in the account's language).
 */
final class UpdateProfile
{
    use ProfileValidationRules;

    /**
     * @param  array<string, mixed>  $input
     */
    public function __invoke(User $user, array $input): User
    {
        $input['email'] = is_string($input['email'] ?? null) ? Str::lower(trim($input['email'])) : null;
        $input['name'] = is_string($input['name'] ?? null) ? trim($input['name']) : null;
        $input['phone'] = is_string($input['phone'] ?? null) && trim($input['phone']) !== '' ? trim($input['phone']) : null;

        /** @var array{name: string, email: string, phone: string|null} $data */
        $data = Validator::make($input, [
            ...$this->profileRules($user->id),
            'phone' => ['nullable', 'string', 'max:30', new IraqiMobile],
        ])->validate();

        $user->fill($data);
        $emailChanged = $user->isDirty('email');

        if ($emailChanged) {
            $user->email_verified_at = null;
        }

        $user->save();

        if ($emailChanged) {
            $user->sendEmailVerificationNotification();
        }

        return $user;
    }
}
