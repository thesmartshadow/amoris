<?php

namespace App\Domain\Checkout;

use Illuminate\Validation\ValidationException;

/**
 * PlaceOrder refused the checkout and wrote nothing (P07 design §8). Rendered like any validation
 * error (Inertia: back to the form, errors bag, page re-rendered from the database). A changed
 * quote also carries what changed (old → new per line, fee, total) for the one-tap re-confirm.
 */
final class CheckoutRejected extends ValidationException
{
    /** @var array<string, mixed>|null */
    public ?array $quoteChange = null;

    /**
     * @param  array<int, LineProblem>  $problems  variant id => problem
     */
    public static function lines(array $problems): self
    {
        $messages = ['lines' => [__('store.checkout.lines_summary')]];
        foreach ($problems as $variantId => $problem) {
            $messages["lines.{$variantId}"] = [$problem->message()];
        }

        return self::withMessages($messages);
    }

    /**
     * @param  array<string, mixed>|null  $change  null when the submitted quote could not be read
     */
    public static function quote(?array $change): self
    {
        $exception = self::withMessages(['quote' => [__('store.checkout.quote_changed')]]);
        $exception->quoteChange = $change;

        return $exception;
    }

    public static function field(string $field, string $message): self
    {
        return self::withMessages([$field => [$message]]);
    }
}
