import { usePage } from '@inertiajs/react';

export type Locale = 'ar' | 'en';
export type DigitStyle = 'latin' | 'arabic_indic';

const defaultCurrency: Record<Locale, string> = { ar: 'د.ع', en: 'IQD' };

function numberingSystem(locale: Locale, digits: DigitStyle): string {
    return locale === 'ar' && digits === 'arabic_indic' ? 'arab' : 'latn';
}

/** Intl formatters are expensive to build (P04 profile: 14 ms of a phone's hydration task; P08
 *  host trace: the header's first count was 14 % of the home's hydration task): only for what
 *  the fast path below cannot format, one per locale / digit style / kind, reused */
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

const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩';

/**
 * P08: the store only formats non-negative whole numbers (IQD, sizes, quantities). For those,
 * Intl's output is plain digits grouped by 3 — «,» in Latin, «٬» (U+066C) in Arabic-Indic, no
 * bidi marks (checked against Node 24 / ICU 78: ar-IQ, en-IQ, en) — so it is built here, with no
 * ICU set-up on the hydration task. Anything else goes through Intl.
 */
function fastFormat(
    value: number,
    arabic: boolean,
    grouped: boolean,
): string | null {
    if (!Number.isSafeInteger(value) || value < 0) {
        return null;
    }
    let text = String(value);
    if (grouped && text.length > 3) {
        text = text.replace(/\B(?=(\d{3})+$)/g, arabic ? '٬' : ',');
    }

    return arabic ? text.replace(/\d/g, (d) => ARABIC_INDIC[Number(d)]) : text;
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
    const number =
        fastFormat(amount, numberingSystem(locale, digits) === 'arab', true) ??
        formatter('price', locale, digits).format(amount);

    return locale === 'ar' ? `${number} ${currency}` : `${currency} ${number}`;
}

/** Plain number in the store's digit style (sizes, quantities, percentages). */
export function formatNumber(
    value: number,
    locale: Locale,
    digits: DigitStyle = 'latin',
): string {
    return (
        fastFormat(value, numberingSystem(locale, digits) === 'arab', false) ??
        formatter('number', locale, digits).format(value)
    );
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
    /** P09: every digit in a text (a hint, a phone number, «1 / 4») in the store's digit style */
    text: (value: string) => string;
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
        text: (value) =>
            numberingSystem(locale, digits) === 'arab'
                ? value.replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])
                : value,
        digits,
    };
}
