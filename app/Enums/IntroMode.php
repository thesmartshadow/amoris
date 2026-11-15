<?php

namespace App\Enums;

use App\Enums\Concerns\HasAdminLabel;
use Filament\Support\Contracts\HasLabel;

/**
 * The unboxing film inside the night hero. Returning visitors always get `short`.
 */
enum IntroMode: string implements HasLabel
{
    use HasAdminLabel;

    case Full = 'full';
    case Short = 'short';
    case Off = 'off';
}
