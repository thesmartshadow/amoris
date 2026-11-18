<?php

namespace App\Domain\Checkout;

use JsonException;

/**
 * What the checkout page showed the customer for one governorate (P07 design §5, Ali §12.1): the
 * lines (size, qty, unit price), the fee and the total. Signed with the app key, so the old values
 * can be shown back to the customer when something changed; a forged quote fails verification.
 * It is never used to price an order: PlaceOrder prices from the locked rows and only compares.
 */
final readonly class Quote
{
    /**
     * @param  list<array{0: int, 1: int, 2: int}>  $lines  [variant id, qty, unit price], sorted by variant id
     */
    public function __construct(
        public int $governorateId,
        public array $lines,
        public ?int $fee,
        public int $total,
    ) {}

    public function sign(): string
    {
        $body = base64_encode(json_encode([
            'g' => $this->governorateId,
            'l' => $this->lines,
            'f' => $this->fee,
            't' => $this->total,
        ], JSON_THROW_ON_ERROR));

        return $body.'.'.self::mac($body);
    }

    public static function verify(mixed $signed): ?self
    {
        if (! is_string($signed) || substr_count($signed, '.') !== 1) {
            return null;
        }
        [$body, $mac] = explode('.', $signed);
        if (! hash_equals(self::mac($body), $mac)) {
            return null;
        }

        try {
            $data = json_decode((string) base64_decode($body, true), true, flags: JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return null;
        }

        if (! is_array($data) || ! is_int($data['g'] ?? null) || ! is_array($data['l'] ?? null) || ! is_int($data['t'] ?? null)
            || (($data['f'] ?? null) !== null && ! is_int($data['f']))) {
            return null;
        }

        $lines = [];
        foreach ($data['l'] as $line) {
            if (! is_array($line) || count($line) !== 3 || ! is_int($line[0]) || ! is_int($line[1]) || ! is_int($line[2])) {
                return null;
            }
            $lines[] = [$line[0], $line[1], $line[2]];
        }

        return new self($data['g'], $lines, $data['f'], $data['t']);
    }

    public function equals(self $other): bool
    {
        return $this->governorateId === $other->governorateId
            && $this->lines === $other->lines
            && $this->fee === $other->fee
            && $this->total === $other->total;
    }

    private static function mac(string $body): string
    {
        return hash_hmac('sha256', 'checkout-quote|'.$body, (string) config('app.key'));
    }
}
