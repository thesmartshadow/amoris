<?php

namespace App\Enums;

use App\Enums\Concerns\HasAdminLabel;
use Filament\Support\Contracts\HasLabel;

enum StockDeductionMode: string implements HasLabel
{
    use HasAdminLabel;

    case OnPlace = 'on_place';
    case OnConfirm = 'on_confirm';
}
