<?php

namespace App\Actions\Account;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Models\User;
use App\Notifications\EmailChangedNotice;
use App\Rules\IraqiMobile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

/**
 * The customer edits their own name, email and phone (SPEC §6). A new email address needs the
 * current password, must be confirmed again (a fresh verification email is sent in the account's
 * language), and the previous address is told.
 */
final class UpdateProfile
{
    use PasswordValidationRules;
    use ProfileValidationRules;

    /**
     * @param  array<string, mixed>  $input
     */
    public function __invoke(User $user, array $input): User
    {
        $input['email'] = is_string($input['email'] ?? null) ? Str::lower(trim($input['email'])) : null;
        $input['name'] = is_string($input['name'] ?? null) ? trim($input['name']) : null;
        $input['phone'] = is_string($input['phone'] ?? null) && trim($input['phone']) !== '' ? trim($input['phone']) : null;

        $emailChanging = $input['email'] !== $user->email;

        /** @var array{name: string, email: string, phone: string|null, current_password?: string} $data */
        $data = Validator::make($input, [
            ...$this->profileRules($user->id),
            'phone' => ['nullable', 'string', 'max:30', new IraqiMobile],
            // a new email is a new way into the account: the current password is asked for
            ...($emailChanging ? ['current_password' => $this->currentPasswordRules()] : []),
        ])->validate();

        $previousEmail = $user->email;
        $user->fill(['name' => $data['name'], 'email' => $data['email'], 'phone' => $data['phone']]);
        $emailChanged = $user->isDirty('email');

        if ($emailChanged) {
            $user->email_verified_at = null;
        }

        $user->save();

        if ($emailChanged) {
            $user->sendEmailVerificationNotification();
            // the previous address is told, so a hijacked session cannot move the account quietly
            Notification::route('mail', $previousEmail)
                ->notify((new EmailChangedNotice($user->email))->locale($user->preferredLocale()));
        }

        return $user;
    }
}
