<?php

namespace App\Listeners;

use App\Events\OrderPlaced;
use App\Notifications\OrderConfirmationEmail;
use App\Settings\OrderSettings;
use Illuminate\Contracts\Queue\ShouldQueue;

/**
 * New order → the customer's confirmation email in the order's language, when the owner keeps
 * `orders.send_customer_email` on (DOMAIN §4, §9) and the customer has confirmed the address:
 * an unproven address may belong to someone else (P07 F6). Queued after the order is
 * committed, so a mail or notification failure never turns a placed order into an error page.
 */
class SendOrderConfirmation implements ShouldQueue
{
    public function __construct(private OrderSettings $settings) {}

    public function handle(OrderPlaced $event): void
    {
        $order = $event->order;

        if (! $this->settings->send_customer_email || $order->user === null || ! $order->user->hasVerifiedEmail()) {
            return;
        }

        $order->user->notify((new OrderConfirmationEmail($order))->locale($order->locale));
    }
}
