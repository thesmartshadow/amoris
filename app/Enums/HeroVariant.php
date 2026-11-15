<?php

namespace App\Enums;

use App\Enums\Concerns\HasAdminLabel;
use Filament\Support\Contracts\HasLabel;

/**
 * `night` = S0 preloader + S1 unboxing + S2 two worlds (one block); `two_boxes` = the static hero.
 */
enum HeroVariant: string implements HasLabel
{
    use HasAdminLabel;

    case Night = 'night';
    case TwoBoxes = 'two_boxes';
}
