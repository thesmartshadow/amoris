<?php

namespace App\Enums;

use App\Enums\Concerns\HasAdminLabel;
use Filament\Support\Contracts\HasLabel;

enum StockMovementReason: string implements HasLabel
{
    use HasAdminLabel;

    case OrderPlaced = 'order_placed';
    case OrderConfirmed = 'order_confirmed';
    case OrderCancelled = 'order_cancelled';
    case AdminAdjust = 'admin_adjust';
    case Import = 'import';
}
