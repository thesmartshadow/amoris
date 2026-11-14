<?php

namespace App\Settings;

use App\Enums\MotionLevel;
use Spatie\LaravelSettings\Settings;

class ExperienceSettings extends Settings
{
    // Still capability-gated on the client (tiers).
    public bool $enable_3d_hero;

    public bool $enable_intro_animation;

    // Site-wide reduction on top of the OS setting.
    public MotionLevel $motion_level;

    public static function group(): string
    {
        return 'experience';
    }
}
