<?php

namespace App\Enums;

use App\Enums\Concerns\HasAdminLabel;
use Filament\Support\Contracts\HasLabel;

enum ArabicDigits: string implements HasLabel
{
    use HasAdminLabel;

    case Latin = 'latin';
    case ArabicIndic = 'arabic_indic';
}
