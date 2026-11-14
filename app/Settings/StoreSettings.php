<?php

namespace App\Settings;

use Spatie\LaravelSettings\Settings;

class StoreSettings extends Settings
{
    /** @var array<string, string> */
    public array $name;

    /** @var list<string> */
    public array $phones;

    /** @var array<string, string> */
    public array $address;

    public ?string $map_url;

    /** @var array<string, string> */
    public array $socials;

    /** @var array<string, string> */
    public array $opening_hours;

    public static function group(): string
    {
        return 'store';
    }
}
