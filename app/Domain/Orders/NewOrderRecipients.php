<?php

namespace App\Domain\Orders;

use App\Enums\AdminRole;
use App\Models\Admin;
use App\Settings\OrderSettings;

/**
 * Who gets the new-order email: `orders.notification_emails`, or — when that list is empty — every
 * active owner, so a new order is never announced to nobody.
 */
final class NewOrderRecipients
{
    /**
     * @return list<string>
     */
    public static function emails(): array
    {
        $configured = array_values(array_filter(
            app(OrderSettings::class)->notification_emails,
            fn (string $email): bool => filter_var($email, FILTER_VALIDATE_EMAIL) !== false,
        ));

        return $configured !== [] ? $configured : self::activeOwnerEmails();
    }

    /**
     * @return list<string>
     */
    public static function activeOwnerEmails(): array
    {
        return array_values(Admin::query()
            ->where('role', AdminRole::Owner)
            ->where('is_active', true)
            ->orderBy('id')
            ->pluck('email')
            ->all());
    }
}
