export type Locale = 'ar' | 'en';
export type DigitStyle = 'latin' | 'arabic_indic';

const currencyLabel: Record<Locale, string> = { ar: 'د.ع', en: 'IQD' };

/**
 * Integer IQD -> display string. Digit style follows the store setting
 * `display.arabic_digits` (DOMAIN.md §9); English always uses Latin digits.
 */
export function formatPrice(
    amount: number,
    locale: Locale,
    digits: DigitStyle = 'latin',
): string {
    const numberingSystem =
        locale === 'ar' && digits === 'arabic_indic' ? 'arab' : 'latn';
    const number = new Intl.NumberFormat(locale === 'ar' ? 'ar-IQ' : 'en-IQ', {
        numberingSystem,
        maximumFractionDigits: 0,
    }).format(amount);

    return locale === 'ar'
        ? `${number} ${currencyLabel.ar}`
        : `${currencyLabel.en} ${number}`;
}

/** Plain number in the store's digit style (sizes, quantities). */
export function formatNumber(
    value: number,
    locale: Locale,
    digits: DigitStyle = 'latin',
): string {
    return new Intl.NumberFormat(locale === 'ar' ? 'ar-IQ' : 'en', {
        numberingSystem:
            locale === 'ar' && digits === 'arabic_indic' ? 'arab' : 'latn',
        useGrouping: false,
    }).format(value);
}
