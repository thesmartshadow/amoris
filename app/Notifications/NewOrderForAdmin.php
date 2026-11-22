<?php

namespace App\Notifications;

use App\Filament\Resources\Orders\OrderResource;
use App\Models\Order;
use Filament\Actions\Action;
use Filament\Notifications\Notification as FilamentNotification;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Number;

/**
 * In-panel bell notification for a new order (database channel, read by Filament's polling),
 * rendered in the panel's default language.
 * Holds only the number and total — no customer address or phone.
 */
class NewOrderForAdmin extends Notification
{
    use Queueable;

    public function __construct(public readonly Order $order) {}

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * @return array<string, mixed>
     */
    public function toDatabase(object $notifiable): array
    {
        $facts = ['type' => 'new_order', 'order_id' => $this->order->id, 'number' => $this->order->number, 'total' => $this->order->total];

        // Rendered in the panel's default language for anything that reads the row as is; the bell
        // (App\Livewire\AdminDatabaseNotifications) renders it again from `amoris` in the
        // viewer's language (P09: an admin on the English switch no longer sees Arabic)
        return [...self::render($facts, (string) config('app.admin_locale', 'ar'))->getDatabaseMessage(), 'amoris' => $facts];
    }

    /**
     * @param  array{type: string, order_id: int, number: string, total: int}  $facts
     */
    public static function render(array $facts, string $locale): FilamentNotification
    {
        return FilamentNotification::make()
            ->title(__('admin.notifications.new_order_title', ['number' => $facts['number']], $locale))
            ->body(__('admin.notifications.new_order_body', ['total' => Number::format($facts['total']).' '.__('admin.money.iqd', locale: $locale)], $locale))
            ->icon('heroicon-o-shopping-bag')
            ->iconColor('warning')
            ->actions([
                Action::make('view')
                    ->label(__('admin.notifications.open', locale: $locale))
                    ->url(OrderResource::getUrl('view', ['record' => $facts['order_id']], panel: 'admin'))
                    ->markAsRead(),
            ]);
    }
}
