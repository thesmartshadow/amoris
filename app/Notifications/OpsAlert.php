<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * P10a: one operations problem found by amoris:monitor (failed jobs, disk, queue backlog). Sent
 * immediately (a stuck queue must not hold its own alert). No customer data: job names only.
 */
final class OpsAlert extends Notification
{
    /**
     * @param  'failed_jobs'|'disk'|'backlog'  $kind
     * @param  array<string, string|int>  $values
     */
    public function __construct(public readonly string $kind, public readonly array $values) {}

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $what = __("ops.{$this->kind}.what", $this->values);

        return (new MailMessage)
            ->subject(__('ops.subject', ['what' => $what]))
            ->line(__("ops.{$this->kind}.line", $this->values))
            ->line(__("ops.{$this->kind}.action"))
            ->line(__('ops.footer'));
    }
}
