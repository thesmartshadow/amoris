<?php

namespace App\Enums;

/**
 * Independent of OrderStatus: set to paid when the cash is collected.
 */
enum PaymentStatus: string
{
    case Unpaid = 'unpaid';
    case Paid = 'paid';
}
