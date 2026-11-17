<?php

namespace App\Rules;

use App\Domain\Phone\IraqiPhone;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * An Iraqi mobile number as people type it (DOMAIN §7): `07…`, `+964 7…`, `9647…`, Arabic-Indic
 * digits, spaces or dashes. The models store the normalized `07XXXXXXXXX`.
 */
final class IraqiMobile implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || ! IraqiPhone::isValid($value)) {
            $fail('validation.iraqi_mobile')->translate();
        }
    }
}
