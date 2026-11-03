// Price with optional old price (struck) — tabular digits, units at the physical right.
import { usePage } from '@inertiajs/react';
import { formatPrice } from '@/lib/format-price';
import type { DigitStyle } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export function PriceBlock({
    price,
    compareAt,
    digits = 'latin',
    size = 'md',
    className,
}: {
    price: number;
    compareAt?: number;
    digits?: DigitStyle;
    size?: 'md' | 'lg';
    className?: string;
}) {
    const { locale } = usePage().props;
    const t = useT();
    const discounted = compareAt !== undefined && compareAt > price;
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
                {formatPrice(price, locale, digits)}
            </span>
            {discounted && (
                <>
                    <span className="sr-only">{t('store.price.was')}</span>
                    <del className="price text-sm text-ink-600">
                        {formatPrice(compareAt, locale, digits)}
                    </del>
                    <span className="text-sm font-medium text-wine-900">
                        {t('store.price.save', {
                            percent:
                                locale === 'ar' && digits === 'arabic_indic'
                                    ? percent.toLocaleString('ar-IQ')
                                    : percent,
                        })}
                    </span>
                </>
            )}
        </p>
    );
}
