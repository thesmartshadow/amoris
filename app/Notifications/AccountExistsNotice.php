<?php

namespace App\Notifications;

use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Someone tried to register with an email that already has an account (P07 step 0). The form
 * answered as for any registration; the owner is told here, in the account's language.
 */
final class AccountExistsNotice extends Notification implements ShouldBeEncrypted, ShouldQueue
{
    use Queueable;

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(User $notifiable): MailMessage
    {
        return AccountActionMail::make(
            subject: __('mail.account_exists.subject'),
            heading: __('mail.account_exists.heading', ['name' => $notifiable->name]),
            lines: [__('mail.account_exists.line'), __('mail.account_exists.reset')],
            button: __('mail.account_exists.button'),
            url: route('login', ['locale' => $notifiable->preferredLocale()]),
            note: __('mail.account_exists.note'),
        );
    }
}
