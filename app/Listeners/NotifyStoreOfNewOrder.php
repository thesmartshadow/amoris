<?php

namespace App\Listeners;

use App\Domain\Auth\AdminPermission;
use App\Domain\Orders\NewOrderRecipients;
use App\Events\OrderPlaced;
use App\Models\Admin;
use App\Notifications\NewOrderEmail;
use App\Notifications\NewOrderForAdmin;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Support\Facades\Notification;

/**
 * New order → a bell notification for every active admin who may see orders, and one queued email
 * to the store's notification recipients (DOMAIN.md §4). Queued after commit (P07 audit F4).
 */
class NotifyStoreOfNewOrder implements ShouldQueue
{
    public function handle(OrderPlaced $event): void
    {
        $admins = Admin::query()->where('is_active', true)->get()
            ->filter(fn (Admin $admin): bool => $admin->holds(AdminPermission::OrdersView));

        Notification::send($admins, new NewOrderForAdmin($event->order));

        $emails = NewOrderRecipients::emails();

        if ($emails !== []) {
            Notification::route('mail', $emails)->notify((new NewOrderEmail($event->order))->locale('ar'));
        }
    }
}
