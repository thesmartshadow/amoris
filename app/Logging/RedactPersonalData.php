<?php

namespace App\Logging;

use Illuminate\Log\Logger;
use Monolog\Logger as MonologLogger;
use Monolog\LogRecord;

/**
 * P09 (DOMAIN §6.10, audit S7): log records never keep customers' contact data. Emails, Iraqi
 * phone numbers (07…, +964…, Arabic-Indic digits) and PostgreSQL's `DETAIL: Key (…)=(…)` values
 * are replaced before a record is written, in the message and in the context/extra values.
 * Applied as a `tap` on the file channels (config/logging.php). Query bindings are masked at
 * the source too (`mask_bindings_in_exception_messages`, config/database.php).
 */
final class RedactPersonalData
{
    private const array PATTERNS = [
        '/[\p{L}\p{N}._%+\-]+@[\p{L}\p{N}.\-]+\.\p{L}{2,}/u' => '[email]',
        '/(?<![\d٠-٩])(?:\+?964|00964|[0٠])?[\s\-]?[7٧][\d٠-٩](?:[\s\-]?[\d٠-٩]){8}(?![\d٠-٩])/u' => '[phone]',
        '/(DETAIL:\s+Key \([^)]*\)=)\([^)]*\)/u' => '$1([redacted])',
    ];

    public function __invoke(Logger $logger): void
    {
        $monolog = $logger->getLogger();

        if (! $monolog instanceof MonologLogger) {
            return;
        }

        $monolog->pushProcessor(fn (LogRecord $record): LogRecord => $record->with(
            message: self::redact($record->message),
            context: self::redactArray($record->context),
            extra: self::redactArray($record->extra),
        ));
    }

    public static function redact(string $text): string
    {
        return (string) preg_replace(array_keys(self::PATTERNS), array_values(self::PATTERNS), $text);
    }

    /**
     * @param  array<mixed>  $values
     * @return array<mixed>
     */
    private static function redactArray(array $values): array
    {
        array_walk_recursive($values, function (mixed &$value): void {
            if (is_string($value)) {
                $value = self::redact($value);
            } elseif ($value instanceof \Throwable) {
                $value = get_class($value).': '.self::redact($value->getMessage()).' @ '.$value->getFile().':'.$value->getLine();
            }
        });

        return $values;
    }
}
