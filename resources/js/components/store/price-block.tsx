// Price with optional old price (struck) — tabular digits, units at the physical right.
import {
    formatNumber,
    formatPercent,
    formatPrice,
    useFormat,
} from '@/lib/format-price';
import type { DigitStyle } from '@/lib/format-price';
import { usePage } from '@inertiajs/react';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export function PriceBlock({
    price,
    compareAt,
    size = 'md',
    digits,
    className,
}: {
    price: number;
    compareAt?: number | null;
    /** design lab only: show a digit style other than the store setting */
    digits?: DigitStyle;
    size?: 'md' | 'lg';
    className?: string;
}) {
    const store = useFormat();
    const { locale } = usePage().props;
    const shown = digits ?? store.digits;
    const currency = usePage().props.shell?.display.currency;
    const format = digits
        ? {
              price: (n: number) => formatPrice(n, locale, shown, currency),
              number: (n: number) => formatNumber(n, locale, shown),
              percent: (n: number) => formatPercent(n, locale, shown),
          }
        : store;
    const t = useT();
    const discounted =
        compareAt !== undefined && compareAt !== null && compareAt > price;
    const percent = discounted
        ? Math.round(((compareAt - price) / compareAt) * 100)
        : 0;

    return (
        <p className={cn('flex flex-wrap items-baseline gap-x-3', className)}>
            <span className="sr-only">{t('store.price.now')}</span>
            <span
                className={cn(
                    'price font-medium text-ink-900',
                    size === 'lg' ? 'text-2xl' : 'text-base',
                )}
            >
                {format.price(price)}
            </span>
            {discounted && (
                <>
                    <span className="sr-only">{t('store.price.was')}</span>
                    <del className="price text-sm text-ink-600">
                        {format.price(compareAt)}
                    </del>
                    <span className="text-sm font-medium text-wine-900">
                        {t('store.price.save', {
                            percent: format.percent(percent),
                        })}
                    </span>
                </>
            )}
        </p>
    );
}
