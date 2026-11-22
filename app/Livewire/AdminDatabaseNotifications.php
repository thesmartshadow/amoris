<?php

namespace App\Livewire;

use App\Notifications\NewOrderForAdmin;
use Filament\Notifications\Livewire\DatabaseNotifications;
use Filament\Notifications\Notification;
use Illuminate\Notifications\DatabaseNotification;

/**
 * P09 (Later P03, admin EN gap): the admin bell renders AMORIS notifications from their stored
 * facts in the viewer's language (SetAdminLocale has set it for this request), not in the language
 * the row was written in. Other notifications are shown as stored.
 */
class AdminDatabaseNotifications extends DatabaseNotifications
{
    public function getNotification(DatabaseNotification $notification): Notification
    {
        $facts = $notification->data['amoris'] ?? null;

        if (is_array($facts) && ($facts['type'] ?? null) === 'new_order' && isset($facts['order_id'], $facts['number'], $facts['total'])) {
            /** @var array{type: string, order_id: int, number: string, total: int} $facts */
            return NewOrderForAdmin::render($facts, app()->getLocale())
                ->id($notification->getKey())
                ->date($this->formatNotificationDate($notification->getAttributeValue('created_at')));
        }

        return parent::getNotification($notification);
    }
}
