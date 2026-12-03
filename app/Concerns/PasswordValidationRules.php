<?php

namespace App\Concerns;

use App\Support\Preview;
use Illuminate\Contracts\Validation\Rule;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Validation\Rules\Password;

/**
 * Customer passwords (P06): sensible, not hostile — at least 8 characters, and in production
 * not a password known from public breaches. No composition rules and no confirmation field
 * (the forms offer "show password" instead). Admin passwords keep Password::defaults().
 */
trait PasswordValidationRules
{
    /**
     * @return array<int, Rule|ValidationRule|array<mixed>|string>
     */
    protected function passwordRules(): array
    {
        return ['required', 'string', 'max:255', self::customerPassword()];
    }

    /**
     * @return array<int, ValidationRule|array<mixed>|string>
     */
    protected function currentPasswordRules(): array
    {
        return ['required', 'string', 'current_password:web'];
    }

    public static function customerPassword(): Password
    {
        $rule = Password::min(8);

        return Preview::productionLike() ? $rule->uncompromised() : $rule;
    }
}
