<?php

namespace App\Settings;

use Spatie\LaravelSettings\Settings;

class AccountSettings extends Settings
{
    // D5: enforced at checkout (P07).
    public bool $require_verified_email;

    public static function group(): string
    {
        return 'accounts';
    }
}
