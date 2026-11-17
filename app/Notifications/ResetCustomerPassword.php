<?php

namespace App\Notifications;

use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** "Choose a new password" in the account's language. Queued, encrypted (the token never sits
 *  readable in Redis or failed_jobs). */
final class ResetCustomerPassword extends Notification implements ShouldBeEncrypted, ShouldQueue
{
    use Queueable;

    public function __construct(public string $token) {}

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(User $notifiable): MailMessage
    {
        $minutes = (int) config('auth.passwords.users.expire', 60);
        $url = route('password.reset', [
            'locale' => $notifiable->preferredLocale(),
            'token' => $this->token,
            'email' => $notifiable->getEmailForPasswordReset(),
        ]);

        return AccountActionMail::make(
            subject: __('mail.reset.subject'),
            heading: __('mail.reset.heading'),
            lines: [__('mail.reset.line')],
            button: __('mail.reset.button'),
            url: $url,
            note: __('mail.reset.note', ['minutes' => $minutes]),
        );
    }
}
