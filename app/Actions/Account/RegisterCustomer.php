<?php

namespace App\Actions\Account;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Models\User;
use App\Notifications\AccountExistsNotice;
use Illuminate\Auth\Events\Registered;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

/**
 * Registration that never tells whether an email already has an account (owner, P06 → P07 step 0).
 *
 * The form is validated without a uniqueness rule, so a new and a taken email get the same
 * answer. A new email becomes an account (unverified; the verification email is queued) and the
 * visitor signs in with the password they chose. A taken email changes nothing: its owner gets
 * a queued "you already have an account — sign in or reset your password" email in the
 * account's language, at most once per 10 minutes, so the form cannot be used to flood them.
 * Both paths hash the password, so their timing stays alike. The visitor is never signed in here.
 */
final class RegisterCustomer
{
    use PasswordValidationRules, ProfileValidationRules;

    public const int NOTICE_DECAY_SECONDS = 600;

    /**
     * @param  array<string, mixed>  $input
     * @return string the normalised email (shown on the "check your email" page)
     */
    public function __invoke(array $input): string
    {
        $input['email'] = is_string($input['email'] ?? null) ? Str::lower(trim($input['email'])) : null;
        $input['name'] = is_string($input['name'] ?? null) ? trim($input['name']) : null;

        /** @var array{name: string, email: string, password: string} $data */
        $data = Validator::make($input, [
            'name' => $this->nameRules(),
            'email' => $this->registrationEmailRules(),
            'password' => $this->passwordRules(),
        ])->validate();

        $existing = User::query()->where('email', $data['email'])->first();

        if ($existing !== null) {
            Hash::make($data['password']);
            $this->tellOwner($existing);

            return $data['email'];
        }

        try {
            $user = User::create([
                'name' => $data['name'],
                'email' => $data['email'],
                'password' => $data['password'],
                'locale' => app()->getLocale(),
            ]);
        } catch (UniqueConstraintViolationException) {
            // registered a moment ago by a parallel request: the same answer as a taken email
            $owner = User::query()->where('email', $data['email'])->first();
            if ($owner !== null) {
                $this->tellOwner($owner);
            }

            return $data['email'];
        }

        event(new Registered($user));

        return $data['email'];
    }

    private function tellOwner(User $owner): void
    {
        RateLimiter::attempt(
            'account-exists-notice:'.$owner->id,
            1,
            fn () => $owner->notify(new AccountExistsNotice),
            self::NOTICE_DECAY_SECONDS,
        );
    }
}
