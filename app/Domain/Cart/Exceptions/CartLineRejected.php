<?php

namespace App\Domain\Cart\Exceptions;

use RuntimeException;

/**
 * An add-to-cart the server refuses. `reason` is a translation key under `store.cart.rejected.*`;
 * `max` is how many of that size the visitor may hold (for the over-limit message).
 */
final class CartLineRejected extends RuntimeException
{
    public const string UNAVAILABLE = 'unavailable';

    public const string SOLD_OUT = 'sold_out';

    public const string OVER_LIMIT = 'over_limit';

    public function __construct(public readonly string $reason, public readonly int $max = 0)
    {
        parent::__construct("Cart line rejected: {$reason} (max {$max}).");
    }
}
