<?php

namespace App\Domain\Checkout;

/** What a cart line's size is right now: on sale (variant, product and brand active), stock, price. */
final readonly class LineState
{
    public function __construct(
        public int $variantId,
        public bool $onSale,
        public int $stock,
        public int $price,
        public ?int $compareAtPrice,
    ) {}
}
