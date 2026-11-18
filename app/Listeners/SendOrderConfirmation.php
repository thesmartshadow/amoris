<?php

namespace App\Listeners;

use App\Events\OrderPlaced;
use App\Notifications\OrderConfirmationEmail;
use App\Settings\OrderSettings;

/**
 * New order → the customer's confirmation email in the order's language, when the owner keeps
 * `orders.send_customer_email` on (DOMAIN §4, §9). Runs after the order is committed.
 */
class SendOrderConfirmation
{
    public function __construct(private OrderSettings $settings) {}

    public function handle(OrderPlaced $event): void
    {
        $order = $event->order;

        if (! $this->settings->send_customer_email || $order->user === null) {
            return;
        }

        $order->user->notify((new OrderConfirmationEmail($order))->locale($order->locale));
    }
}
