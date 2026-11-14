<?php

namespace App\Settings;

use Spatie\LaravelSettings\Settings;

/**
 * Rich-text policy pages; an empty text hides its page.
 */
class PolicySettings extends Settings
{
    /** @var array<string, string> */
    public array $exchange;

    /** @var array<string, string> */
    public array $returns;

    /** @var array<string, string> */
    public array $cancellation;

    /** @var array<string, string> */
    public array $privacy;

    /** @var array<string, string> */
    public array $terms;

    public static function group(): string
    {
        return 'policies';
    }
}
