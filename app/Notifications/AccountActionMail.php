<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;

/** Builds the one-action account emails on the shared AMORIS layout (HTML + plain text). */
final class AccountActionMail
{
    /**
     * @param  list<string>  $lines
     */
    public static function make(string $subject, string $heading, array $lines, string $button, string $url, ?string $note = null): MailMessage
    {
        return (new MailMessage)
            ->subject($subject)
            ->view(['mail.auth.action', 'mail.auth.action-text'], [
                'heading' => $heading,
                'preheader' => $lines[0] ?? $heading,
                'lines' => $lines,
                'button' => $button,
                'url' => $url,
                'note' => $note,
            ]);
    }
}
