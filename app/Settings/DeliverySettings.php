<?php

namespace App\Settings;

use App\Enums\DeliveryFeeMode;
use Spatie\LaravelSettings\Settings;

class DeliverySettings extends Settings
{
    // D2. Snapshotted onto each order.
    public DeliveryFeeMode $fee_mode;

    // Integer IQD, used when fee_mode = flat.
    public ?int $flat_fee;

    /** @var array<string, string> */
    public array $checkout_note;

    public static function group(): string
    {
        return 'delivery';
    }
}
