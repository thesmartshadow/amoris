// Dieline size selector (DESIGN §6/§8): each size is a dimension annotation;
// sold-out sizes stay visible, disabled, labelled «نفد».
import { usePage } from '@inertiajs/react';
import { useId, useRef } from 'react';
import { useKeepCheckedRadio } from '@/components/store/ui/field';
import { formatNumber } from '@/lib/format-price';
import type { DigitStyle } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export type SizeOption = { ml: number; inStock: boolean };

export function SizeSelector({
    sizes,
    value,
    onChange,
    digits = 'latin',
}: {
    sizes: SizeOption[];
    value: number;
    onChange: (ml: number) => void;
    digits?: DigitStyle;
}) {
    const t = useT();
    const { locale } = usePage().props;
    const name = useId();
    const group = useRef<HTMLFieldSetElement>(null);
    // a size tapped before the page hydrated is the one chosen (P10a-QA D-7)
    useKeepCheckedRadio(group, String(value), (ml) => onChange(Number(ml)));

    return (
        <fieldset ref={group} className="grid gap-3">
            <legend className="mb-3 text-sm font-medium text-ink-900">
                {t('store.size.label')}
            </legend>
            <div className="flex flex-wrap gap-2">
                {sizes.map((s) => {
                    const id = `${name}-${s.ml}`;
                    const checked = s.ml === value;

                    return (
                        <label
                            key={s.ml}
                            htmlFor={id}
                            className={cn(
                                'group relative grid min-h-14 min-w-24 cursor-pointer place-items-center px-4 pt-2 pb-3 has-focus-visible:outline has-focus-visible:outline-1 has-focus-visible:outline-offset-2 has-focus-visible:outline-foil-ink',
                                checked
                                    ? 'bg-g-fill text-ivory-50'
                                    : 'text-ink-900 hover:bg-ivory-100',
                                !s.inStock &&
                                    'cursor-not-allowed text-ink-600 hover:bg-transparent',
                            )}
                        >
                            <input
                                id={id}
                                type="radio"
                                name={name}
                                data-choice={s.ml}
                                className="sr-only"
                                checked={checked}
                                disabled={!s.inStock}
                                onChange={() => onChange(s.ml)}
                            />
                            <span
                                className={cn(
                                    'price text-base',
                                    !s.inStock && 'line-through',
                                )}
                            >
                                {formatNumber(s.ml, locale, digits)}{' '}
                                {t('store.size.unit')}
                            </span>
                            {!s.inStock && (
                                <span className="text-xs">
                                    {t('store.size.sold_out')}
                                </span>
                            )}
                            {/* dieline: ticks at both ends + dimension line */}
                            <span
                                aria-hidden="true"
                                className={cn(
                                    'absolute inset-x-2 bottom-1.5 h-2 border-x',
                                    checked
                                        ? 'border-foil-500'
                                        : 'border-ink-600',
                                )}
                            >
                                <span
                                    className={cn(
                                        'absolute inset-x-0 top-1/2 h-px',
                                        checked ? 'bg-foil-500' : 'bg-ink-600',
                                    )}
                                />
                            </span>
                        </label>
                    );
                })}
            </div>
        </fieldset>
    );
}
