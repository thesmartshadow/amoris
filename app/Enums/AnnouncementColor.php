<?php

namespace App\Enums;

use App\Enums\Concerns\HasAdminLabel;
use Filament\Support\Contracts\HasLabel;

enum AnnouncementColor: string implements HasLabel
{
    use HasAdminLabel;

    case Navy = 'navy';
    case Wine = 'wine';
    case Ivory = 'ivory';
}
