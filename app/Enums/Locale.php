<?php

namespace App\Enums;

use App\Enums\Concerns\HasAdminLabel;
use Filament\Support\Contracts\HasLabel;

enum Locale: string implements HasLabel
{
    use HasAdminLabel;

    case Ar = 'ar';
    case En = 'en';
}
