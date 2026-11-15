<?php

namespace App\Enums;

use App\Enums\Concerns\HasAdminLabel;
use Filament\Support\Contracts\HasLabel;

enum DeliveryFeeMode: string implements HasLabel
{
    use HasAdminLabel;

    case PerGovernorate = 'per_governorate';
    case Flat = 'flat';
    case OnCall = 'on_call';
}
