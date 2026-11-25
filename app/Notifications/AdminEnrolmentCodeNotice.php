<?php

namespace App\Notifications;

use App\Domain\Auth\MfaEnrolmentCode;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use SensitiveParameter;

/**
 * P10a: the one-time code that lets an admin bind an authenticator app (MfaEnrolmentCode). Sent
 * immediately (notifyNow), never queued. The message also says what to do when the admin did not
 * ask for it: someone else holds the password.
 */
final class AdminEnrolmentCodeNotice extends Notification
{
    public function __construct(#[SensitiveParameter] public readonly string $code) {}

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject(__('admin.mfa_enrolment.mail.subject'))
            ->greeting(__('admin.mfa_enrolment.mail.subject'))
            ->line(__('admin.mfa_enrolment.mail.line', ['minutes' => MfaEnrolmentCode::TTL_MINUTES]))
            ->line('**'.$this->code.'**')
            ->line(__('admin.mfa_enrolment.mail.not_you'));
    }
}
