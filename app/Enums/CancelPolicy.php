<?php

namespace App\Enums;

use App\Enums\Concerns\HasAdminLabel;
use Filament\Support\Contracts\HasLabel;

/**
 * Until which status a customer may cancel their own order (setting orders.customer_cancel_until).
 */
enum CancelPolicy: string implements HasLabel
{
    use HasAdminLabel;

    case None = 'none';
    case New = 'new';
    case Confirmed = 'confirmed';

    public function allowsCustomerCancel(OrderStatus $status): bool
    {
        return match ($this) {
            self::None => false,
            self::New => $status === OrderStatus::New,
            self::Confirmed => in_array($status, [OrderStatus::New, OrderStatus::Confirmed], true),
        };
    }
}
