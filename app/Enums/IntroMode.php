<?php

namespace App\Enums;

/**
 * The unboxing film inside the night hero. Returning visitors always get `short`.
 */
enum IntroMode: string
{
    case Full = 'full';
    case Short = 'short';
    case Off = 'off';
}
