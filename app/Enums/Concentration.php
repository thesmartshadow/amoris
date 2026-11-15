<?php

namespace App\Enums;

use App\Enums\Concerns\HasAdminLabel;
use Filament\Support\Contracts\HasLabel;

enum Concentration: string implements HasLabel
{
    use HasAdminLabel;

    case Parfum = 'parfum';
    case Extrait = 'extrait';
    case Edp = 'edp';
    case Edt = 'edt';
    case Edc = 'edc';
    case Oil = 'oil';
    case Other = 'other';
}
