<?php

namespace App\Concerns;

use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Validation\Rule;

/**
 * Customer profile fields. Emails are stored lower-case (the caller lower-cases the input
 * before validating), so uniqueness holds regardless of how the address was typed.
 */
trait ProfileValidationRules
{
    /**
     * @return array<string, array<int, ValidationRule|array<mixed>|string>>
     */
    protected function profileRules(?int $userId = null): array
    {
        return [
            'name' => $this->nameRules(),
            'email' => $this->emailRules($userId),
        ];
    }

    /**
     * @return array<int, ValidationRule|array<mixed>|string>
     */
    protected function nameRules(): array
    {
        return ['required', 'string', 'min:2', 'max:120'];
    }

    /**
     * @return array<int, ValidationRule|array<mixed>|string>
     */
    protected function emailRules(?int $userId = null): array
    {
        return [
            'required',
            'string',
            'email:rfc',
            'max:190',
            $userId === null
                ? Rule::unique(User::class, 'email')
                : Rule::unique(User::class, 'email')->ignore($userId),
        ];
    }

    /**
     * Registration: the email's format only. Whether it is taken is never answered on the form
     * (RegisterCustomer tells the existing owner by email instead).
     *
     * @return array<int, ValidationRule|array<mixed>|string>
     */
    protected function registrationEmailRules(): array
    {
        return ['required', 'string', 'email:rfc', 'max:190'];
    }
}
