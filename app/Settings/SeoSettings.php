<?php

namespace App\Settings;

use Spatie\LaravelSettings\Settings;

class SeoSettings extends Settings
{
    /** @var array<string, string> */
    public array $default_title;

    /** @var array<string, string> */
    public array $default_description;

    // Path on the public disk (uploaded in P03).
    public ?string $og_image_path;

    public static function group(): string
    {
        return 'seo';
    }
}
