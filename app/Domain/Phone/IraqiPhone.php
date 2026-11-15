<?php

namespace App\Domain\Phone;

/**
 * Iraqi mobile numbers (DOMAIN.md §7): stored as `07XXXXXXXXX`, operator prefixes 073–079.
 */
final class IraqiPhone
{
    /** `\z`, not `$`: `$` also matches before a trailing newline. */
    public const string PATTERN = '/^07[3-9]\d{8}\z/';

    /** The same rule as a PostgreSQL CHECK (POSIX regex). */
    public const string SQL_PATTERN = '^07[3-9][0-9]{8}$';

    /**
     * Normalize a typed number to `07XXXXXXXXX`, or null when it is not an Iraqi mobile number.
     */
    public static function normalize(string $input): ?string
    {
        $digits = strtr($input, [
            '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4',
            '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9',
            '۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4',
            '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9',
        ]);
        $digits = (string) preg_replace('/[\s\-().\x{200E}\x{200F}]/u', '', $digits);

        if (str_starts_with($digits, '+')) {
            $digits = '00'.substr($digits, 1);
        }

        if (str_starts_with($digits, '00964')) {
            $digits = substr($digits, 5);
        } elseif (str_starts_with($digits, '964') && strlen($digits) >= 12) {
            $digits = substr($digits, 3);
        }

        if (preg_match('/^7\d{9}$/', $digits) === 1) {
            $digits = '0'.$digits;
        }

        return preg_match(self::PATTERN, $digits) === 1 ? $digits : null;
    }

    public static function isValid(string $input): bool
    {
        return self::normalize($input) !== null;
    }
}
