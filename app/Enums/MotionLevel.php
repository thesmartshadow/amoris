<?php

namespace App\Enums;

use App\Enums\Concerns\HasAdminLabel;
use Filament\Support\Contracts\HasLabel;

enum MotionLevel: string implements HasLabel
{
    use HasAdminLabel;

    case Full = 'full';
    case Reduced = 'reduced';
}
