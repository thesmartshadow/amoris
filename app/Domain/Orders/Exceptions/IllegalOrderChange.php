<?php

namespace App\Domain\Orders\Exceptions;

use App\Enums\OrderStatus;
use RuntimeException;

/**
 * An order change the lifecycle (DOMAIN.md §2) does not allow in the order's current state.
 */
final class IllegalOrderChange extends RuntimeException
{
    public static function transition(OrderStatus $from, OrderStatus $to): self
    {
        return new self("Order cannot move from {$from->value} to {$to->value}.");
    }

    public static function because(string $reason): self
    {
        return new self($reason);
    }
}
