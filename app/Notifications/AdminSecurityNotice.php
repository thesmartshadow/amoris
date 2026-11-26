<?php

namespace App\Notifications;

use App\Enums\AdminAuditAction;
use App\Filament\Pages\AdminAuditLog;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * P09 (audit S12): tells every active owner when an account's authenticator protection drops —
 * app removed, reset on the server, or a recovery code used — so a takeover cannot hide in the
 * audit log. Encrypted on the queue (it carries an admin email).
 */
final class AdminSecurityNotice extends Notification implements ShouldBeEncrypted, ShouldQueue
{
    use Queueable;

    public function __construct(public readonly AdminAuditAction $action, public readonly string $accountEmail)
    {
        $this->afterCommit();
    }

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $what = $this->action->getLabel();

        $title = __('admin.security_notice.subject', ['what' => $what]);

        return StaffMail::make($title, $title, [
            __('admin.security_notice.line', ['what' => $what, 'email' => $this->accountEmail, 'at' => now(config('amoris.timezone'))->format('Y-m-d H:i')]),
            __('admin.security_notice.note'),
        ], button: __('admin.security_notice.open'), url: AdminAuditLog::getUrl(panel: 'admin'));
    }
}
