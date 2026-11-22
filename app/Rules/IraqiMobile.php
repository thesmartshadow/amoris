<?php

namespace App\Rules;

use App\Domain\Phone\IraqiPhone;
use App\Enums\ArabicDigits;
use App\Settings\DisplaySettings;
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
            $message = (string) __('validation.iraqi_mobile');

            // P09 (a11y A1): the example number in the owner's digit style on Arabic pages
            if (app()->getLocale() === 'ar' && app(DisplaySettings::class)->arabic_digits === ArabicDigits::ArabicIndic) {
                $message = strtr($message, ['0' => '٠', '1' => '١', '2' => '٢', '3' => '٣', '4' => '٤', '5' => '٥', '6' => '٦', '7' => '٧', '8' => '٨', '9' => '٩']);
            }

            $fail($message);
        }
    }
}
