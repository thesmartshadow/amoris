<?php

namespace App\Enums;

enum StockMovementReason: string
{
    case OrderPlaced = 'order_placed';
    case OrderConfirmed = 'order_confirmed';
    case OrderCancelled = 'order_cancelled';
    case AdminAdjust = 'admin_adjust';
    case Import = 'import';
}
