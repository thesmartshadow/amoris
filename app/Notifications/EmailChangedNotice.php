<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to the previous address when a customer changes their email (P06 security audit): if the
 * owner did not make the change, they know at once and can call the store.
 */
final class EmailChangedNotice extends Notification implements ShouldBeEncrypted, ShouldQueue
{
    use Queueable;

    public function __construct(public string $newEmail) {}

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return AccountActionMail::make(
            subject: __('mail.email_changed.subject'),
            heading: __('mail.email_changed.heading'),
            lines: [__('mail.email_changed.line', ['email' => $this->newEmail])],
            button: __('mail.email_changed.button'),
            url: route('store.home', ['locale' => app()->getLocale()]),
            note: __('mail.email_changed.note'),
        );
    }
}
