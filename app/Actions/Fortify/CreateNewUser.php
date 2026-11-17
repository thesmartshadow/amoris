<?php

namespace App\Actions\Fortify;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Models\User;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Laravel\Fortify\Contracts\CreatesNewUsers;

/**
 * Registration (SPEC §6): name, email, password — nothing else. The account's language is the
 * storefront's language at sign-up (emails go out in it).
 */
class CreateNewUser implements CreatesNewUsers
{
    use PasswordValidationRules, ProfileValidationRules;

    /**
     * @param  array<string, mixed>  $input
     */
    public function create(array $input): User
    {
        $input['email'] = is_string($input['email'] ?? null) ? Str::lower(trim($input['email'])) : null;
        $input['name'] = is_string($input['name'] ?? null) ? trim($input['name']) : null;

        /** @var array{name: string, email: string, password: string} $data */
        $data = Validator::make($input, [
            ...$this->profileRules(),
            'password' => $this->passwordRules(),
        ])->validate();

        return User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => $data['password'],
            'locale' => app()->getLocale(),
        ]);
    }
}
