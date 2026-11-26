<?php

namespace App\Notifications;

use App\Filament\Resources\Orders\OrderResource;
use App\Models\Order;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Number;

/**
 * Queued new-order email to the store (orders.notification_emails, or the active owners). Arabic,
 * like the panel; links to the order in the panel rather than repeating the customer's address.
 */
class NewOrderEmail extends Notification implements ShouldBeEncrypted, ShouldQueue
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
        $order = $this->order->fresh() ?? $this->order;
        $total = Number::format($order->total).' '.__('admin.money.iqd');

        $title = __('admin.notifications.new_order_title', ['number' => $order->number]);

        return StaffMail::make($title, $title, [
            __('admin.notifications.new_order_body', ['total' => $total]),
            __('admin.notifications.items_count', ['count' => $order->items()->sum('qty')]),
        ], button: __('admin.notifications.open'), url: OrderResource::getUrl('view', ['record' => $order], panel: 'admin'));
    }
}
