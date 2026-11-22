<?php

namespace App\Notifications;

use App\Models\Order;
use App\Models\OrderItem;
use App\Settings\DeliverySettings;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Number;

/**
 * "We received your order" to the customer, in the order's language (P07). Holds what they need:
 * number, items, totals, the delivery fee or that it is set by phone, the governorate/area, cash
 * on delivery and what happens next — no phone number (DOMAIN §6.10). Queued after commit.
 */
final class OrderConfirmationEmail extends Notification implements ShouldBeEncrypted, ShouldQueue
{
    use Queueable;

    public function __construct(public readonly Order $order)
    {
        $this->afterCommit();
    }

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $order = $this->order->fresh(['items']) ?? $this->order;
        $locale = app()->getLocale();
        $money = fn (int $amount): string => __('mail.order.money', ['amount' => Number::format($amount)]);
        $note = app(DeliverySettings::class)->checkout_note[$locale] ?? null;

        return (new MailMessage)
            ->subject(__('mail.order.subject', ['number' => $order->number]))
            ->view(['mail.orders.confirmation', 'mail.orders.confirmation-text'], [
                'heading' => __('mail.order.heading', ['name' => $order->customer_name]),
                'preheader' => __('mail.order.preheader', ['number' => $order->number]),
                'number' => $order->number,
                'lines' => $order->items->sortBy('id')->map(fn (OrderItem $item): array => [
                    'name' => $item->product_name_snapshot[$locale] ?? reset($item->product_name_snapshot),
                    'detail' => __('mail.order.line', ['size' => $item->size_ml, 'qty' => $item->qty]),
                    'total' => $money($item->line_total),
                ])->values()->all(),
                'subtotal' => $money($order->subtotal),
                'fee' => $order->delivery_fee === null ? __('mail.order.fee_pending') : $money($order->delivery_fee),
                'total' => $money($order->total),
                'place' => ($order->shipping_governorate_name[$locale] ?? '').' · '.$order->shipping_area,
                'deliveryNote' => is_string($note) && $note !== '' ? $note : null,
                'url' => route('store.account.orders.show', ['locale' => $locale, 'number' => $order->number]),
            ]);
    }
}
