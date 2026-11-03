// Dieline size selector (DESIGN §6/§8): each size is a dimension annotation;
// sold-out sizes stay visible, disabled, labelled «نفد».
import { usePage } from '@inertiajs/react';
import { useId } from 'react';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export type SizeOption = { ml: number; inStock: boolean };

export function SizeSelector({
    sizes,
    value,
    onChange,
}: {
    sizes: SizeOption[];
    value: number;
    onChange: (ml: number) => void;
}) {
    const t = useT();
    const { locale } = usePage().props;
    const name = useId();

    return (
        <fieldset className="grid gap-3">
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
                                'group relative grid min-h-14 min-w-24 cursor-pointer place-items-center px-4 pt-2 pb-3 has-focus-visible:outline has-focus-visible:outline-1 has-focus-visible:outline-offset-2 has-focus-visible:outline-foil-500',
                                checked
                                    ? 'bg-navy-900 text-ivory-50'
                                    : 'text-ink-900 hover:bg-ivory-100',
                                !s.inStock &&
                                    'cursor-not-allowed text-ink-600 hover:bg-transparent',
                            )}
                        >
                            <input
                                id={id}
                                type="radio"
                                name={name}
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
                                {s.ml.toLocaleString(
                                    locale === 'ar' ? 'ar-IQ' : 'en',
                                    { numberingSystem: 'latn' },
                                )}{' '}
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
