<?php

namespace App\Enums;

use App\Enums\Concerns\HasAdminLabel;
use Filament\Support\Contracts\HasLabel;

/**
 * Independent of OrderStatus: set to paid when the cash is collected.
 */
enum PaymentStatus: string implements HasLabel
{
    use HasAdminLabel;

    case Unpaid = 'unpaid';
    case Paid = 'paid';
}
