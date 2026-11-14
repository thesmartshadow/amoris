<?php

namespace App\Settings;

use App\Enums\ArabicDigits;
use App\Enums\Locale;
use Spatie\LaravelSettings\Settings;

class DisplaySettings extends Settings
{
    // D7: root redirect + x-default.
    public Locale $default_locale;

    // D9: digits in prices/numbers on /ar.
    public ArabicDigits $arabic_digits;

    /** @var array<string, string> */
    public array $currency_label;

    public static function group(): string
    {
        return 'display';
    }
}
