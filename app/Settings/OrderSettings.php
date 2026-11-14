<?php

namespace App\Settings;

use App\Enums\CancelPolicy;
use Spatie\LaravelSettings\Settings;

class OrderSettings extends Settings
{
    // D4: uppercase Latin letters, 1–6. Affects new orders only.
    public string $number_prefix;

    public bool $include_year;

    // Minimum digits of the sequence part, 4–10.
    public int $padding;

    // D8. Snapshotted onto each order.
    public CancelPolicy $customer_cancel_until;

    /** @var list<string> */
    public array $notification_emails;

    public bool $send_customer_email;

    public static function group(): string
    {
        return 'orders';
    }
}
