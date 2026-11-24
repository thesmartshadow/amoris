<?php

namespace App\Notifications;

use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\URL;

/**
 * "Confirm your email" in the account's language, with a signed link under that language's
 * URL prefix. Queued (sent after the response).
 */
final class VerifyCustomerEmail extends Notification implements ShouldBeEncrypted, ShouldQueue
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
        $minutes = (int) config('auth.verification.expire', 60);
        $url = URL::temporarySignedRoute('verification.verify', Carbon::now()->addMinutes($minutes), [
            'locale' => $notifiable->preferredLocale(),
            'id' => $notifiable->getKey(),
            'hash' => sha1($notifiable->getEmailForVerification()),
        ]);

        return AccountActionMail::make(
            subject: __('mail.verify.subject'),
            heading: __('mail.verify.heading', ['name' => $notifiable->name]),
            lines: [__('mail.verify.line')],
            button: __('mail.verify.button'),
            url: $url,
            note: __('mail.verify.note', ['minutes' => $minutes]),
        );
    }
}
