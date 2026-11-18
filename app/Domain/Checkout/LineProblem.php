<?php

namespace App\Domain\Checkout;

/**
 * Why a cart line cannot be ordered as it is (P07 design §8). The same codes are warnings in the
 * cart and per-line errors at checkout. `price_changed` alone does not block an order.
 */
final readonly class LineProblem
{
    public const string UNAVAILABLE = 'unavailable';

    public const string SOLD_OUT = 'sold_out';

    public const string INSUFFICIENT = 'insufficient';

    public const string OVER_LIMIT = 'over_limit';

    public const string PRICE_CHANGED = 'price_changed';

    /**
     * @param  array<string, int>  $params
     */
    public function __construct(public string $code, public array $params = []) {}

    public function blocks(): bool
    {
        return $this->code !== self::PRICE_CHANGED;
    }

    /**
     * The problem of one line, from the variant's current state (null = gone).
     */
    public static function of(?LineState $state, int $qty, int $maxPerLine, ?int $priceSeen = null): ?self
    {
        if ($state === null || ! $state->onSale) {
            return new self(self::UNAVAILABLE);
        }
        if ($state->stock < 1) {
            return new self(self::SOLD_OUT);
        }
        if ($qty > $state->stock) {
            return new self(self::INSUFFICIENT, ['max' => min($state->stock, $maxPerLine)]);
        }
        if ($qty > $maxPerLine) {
            return new self(self::OVER_LIMIT, ['max' => $maxPerLine]);
        }
        if ($priceSeen !== null && $priceSeen !== $state->price) {
            return new self(self::PRICE_CHANGED, ['from' => $priceSeen, 'to' => $state->price]);
        }

        return null;
    }

    /**
     * @return array<string, int|string>
     */
    public function toArray(): array
    {
        return ['code' => $this->code, ...$this->params];
    }

    public function message(): string
    {
        return __('store.checkout.line.'.$this->code, array_map(fn (int $v) => (string) $v, $this->params));
    }
}
