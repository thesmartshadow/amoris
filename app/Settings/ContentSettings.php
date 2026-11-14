<?php

namespace App\Settings;

use Spatie\LaravelSettings\Settings;

class ContentSettings extends Settings
{
    /**
     * The top bar (spec §3), one object as in DOMAIN.md §9. `color` is an AnnouncementColor value.
     *
     * Shape: {active: bool, text: {ar, en}, link: ?string, color: string}.
     *
     * @phpstan-var array<string, mixed>
     */
    public array $announcement;

    public static function group(): string
    {
        return 'content';
    }
}
