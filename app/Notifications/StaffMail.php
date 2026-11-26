<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;

/**
 * P10a-QA D-6: the e-mails to the store's own people (new order, the enrolment code, security
 * notices, server alerts) on the shared AMORIS layout, like the customers' — Laravel's default
 * template set lang but no dir, so the Arabic read left to right. HTML + plain text.
 */
final class StaffMail
{
    /**
     * @param  list<string>  $lines
     */
    public static function make(string $subject, string $heading, array $lines, ?string $code = null, ?string $button = null, ?string $url = null, ?string $note = null): MailMessage
    {
        $mail = (new MailMessage)->subject($subject);

        if ($button !== null && $url !== null) {
            $mail->action($button, $url);
        }

        return $mail->view(['mail.staff.message', 'mail.staff.message-text'], [
            'heading' => $heading,
            'preheader' => $lines[0] ?? $heading,
            'lines' => $lines,
            'code' => $code,
            'button' => $button,
            'url' => $url,
            'note' => $note,
        ]);
    }
}
