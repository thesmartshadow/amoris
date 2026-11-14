<?php

namespace App\Enums;

/**
 * `night` = S0 preloader + S1 unboxing + S2 two worlds (one block); `two_boxes` = the static hero.
 */
enum HeroVariant: string
{
    case Night = 'night';
    case TwoBoxes = 'two_boxes';
}
