import { usePage } from '@inertiajs/react';

export type Locale = 'ar' | 'en';
export type DigitStyle = 'latin' | 'arabic_indic';

const defaultCurrency: Record<Locale, string> = { ar: 'د.ع', en: 'IQD' };

function numberingSystem(locale: Locale, digits: DigitStyle): string {
    return locale === 'ar' && digits === 'arabic_indic' ? 'arab' : 'latn';
}

/** Intl formatters are expensive to build (P04 profile: 14 ms of a phone's hydration task):
 *  one per locale / digit style / kind, reused */
const formatters = new Map<string, Intl.NumberFormat>();

function formatter(
    kind: 'price' | 'number',
    locale: Locale,
    digits: DigitStyle,
): Intl.NumberFormat {
    const key = `${kind}|${locale}|${digits}`;
    let f = formatters.get(key);
    if (!f) {
        f =
            kind === 'price'
                ? new Intl.NumberFormat(locale === 'ar' ? 'ar-IQ' : 'en-IQ', {
                      numberingSystem: numberingSystem(locale, digits),
                      maximumFractionDigits: 0,
                  })
                : new Intl.NumberFormat(locale === 'ar' ? 'ar-IQ' : 'en', {
                      numberingSystem: numberingSystem(locale, digits),
                      useGrouping: false,
                  });
        formatters.set(key, f);
    }

    return f;
}

/**
 * Integer IQD -> display string. Digit style follows the store setting
 * `display.arabic_digits` and the label `display.currency_label` (DOMAIN.md §9);
 * English always uses Latin digits. Components use useFormat(), which reads both.
 */
export function formatPrice(
    amount: number,
    locale: Locale,
    digits: DigitStyle = 'latin',
    currency: string = defaultCurrency[locale],
): string {
    const number = formatter('price', locale, digits).format(amount);

    return locale === 'ar' ? `${number} ${currency}` : `${currency} ${number}`;
}

/** Plain number in the store's digit style (sizes, quantities, percentages). */
export function formatNumber(
    value: number,
    locale: Locale,
    digits: DigitStyle = 'latin',
): string {
    return formatter('number', locale, digits).format(value);
}

/**
 * Whole percent in the store's digit style, with the sign that belongs to those digits:
 * «20%» with Latin digits, «٢٠٪» with Arabic-Indic (P06 step 0: never «٪20»).
 */
export function formatPercent(
    value: number,
    locale: Locale,
    digits: DigitStyle = 'latin',
): string {
    const arabic = numberingSystem(locale, digits) === 'arab';

    return `${formatNumber(value, locale, digits)}${arabic ? '٪' : '%'}`;
}

export type Format = {
    price: (amount: number) => string;
    number: (value: number) => string;
    percent: (value: number) => string;
    digits: DigitStyle;
};

/** The one formatter for the storefront: the owner's digit style and currency label. */
export function useFormat(): Format {
    const { locale, shell } = usePage().props;
    const digits = shell?.display.digits ?? 'latin';
    const currency = shell?.display.currency ?? defaultCurrency[locale];

    return {
        price: (amount) => formatPrice(amount, locale, digits, currency),
        number: (value) => formatNumber(value, locale, digits),
        percent: (value) => formatPercent(value, locale, digits),
        digits,
    };
}
