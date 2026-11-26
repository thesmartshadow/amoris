import { usePage } from '@inertiajs/react';
import type { DigitStyle, Locale } from './format-price';

const formatters = new Map<string, Intl.DateTimeFormat>();

/**
 * A store-local ISO time from the server (`2026-11-17T14:05:00+03:00`, already in the store's
 * time zone, DOMAIN §7) as a date (+ time) in the page's language and the owner's digit style.
 * The wall-clock parts are read from the string and formatted as UTC, so the server render
 * and the visitor's browser print the same thing whatever their own time zone.
 */
export function formatDate(
    iso: string,
    locale: Locale,
    digits: DigitStyle = 'latin',
    withTime = false,
): string {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso);
    if (!m) {
        return iso;
    }
    const [, y, mo, d, h, mi] = m.map(Number);
    const key = `${locale}|${digits}|${withTime}`;
    let f = formatters.get(key);
    if (!f) {
        f = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-IQ' : 'en-GB', {
            numberingSystem:
                locale === 'ar' && digits === 'arabic_indic' ? 'arab' : 'latn',
            timeZone: 'UTC',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            // English: a two-digit 24-hour clock — with `numeric`, Node (the server render)
            // wrote 9:33 and Firefox 09:33, a hydration mismatch (P10a-QA)
            ...(withTime
                ? {
                      hour: locale === 'en' ? '2-digit' : 'numeric',
                      minute: '2-digit',
                  }
                : {}),
        });
        formatters.set(key, f);
    }

    return f.format(new Date(Date.UTC(y, mo - 1, d, h, mi)));
}

export function useFormatDate(): (iso: string, withTime?: boolean) => string {
    const { locale, shell } = usePage().props;
    const digits = shell?.display.digits ?? 'latin';

    return (iso, withTime = false) => formatDate(iso, locale, digits, withTime);
}
