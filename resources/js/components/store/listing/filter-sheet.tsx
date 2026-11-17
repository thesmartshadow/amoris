// The filter sheet (P05): a bottom sheet in the thumb zone on phones, the end-side sheet from lg.
// The visitor's choices stay local until "Show results (N)": N is the live count of the draft,
// asked from the server 250 ms after the last change (the URL does not change before Apply).
import { usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/store/ui/button';
import { Checkbox } from '@/components/store/ui/checkbox';
import { Input } from '@/components/store/ui/field';
import { SheetContent } from '@/components/store/ui/overlay';
import { useFormat } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import type { MessageKey } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { count as countRoute } from '@/routes/store/listing';
import type { ListingFacets, ListingFilters, ListingSort } from '@/types/store';
import { cleared, parseAmount, toQuery } from './listing-state';

const legend = 'mb-2 text-sm font-medium text-ink-900';

export function FilterSheet({
    filters,
    facets,
    defaultSort,
    countIn,
    total,
    onApply,
    hideBrands = false,
    hideCategories = false,
}: {
    filters: ListingFilters;
    facets: ListingFacets | undefined;
    defaultSort: ListingSort;
    countIn: string;
    total: number;
    onApply: (filters: ListingFilters) => void;
    hideBrands?: boolean;
    hideCategories?: boolean;
}) {
    const t = useT();
    const format = useFormat();
    const { locale, shell } = usePage().props;
    const [draft, setDraft] = useState(filters);
    // null = unknown (the count request failed): the button then shows no number
    const [count, setCount] = useState<number | null>(total);
    const [counting, setCounting] = useState(false);
    const first = useRef(true);

    // the live count of the draft (250 ms after the last change, the newest answer wins)
    useEffect(() => {
        if (first.current) {
            first.current = false;

            return;
        }
        const controller = new AbortController();
        setCounting(true);
        const timer = window.setTimeout(() => {
            fetch(
                countRoute.url(
                    { locale },
                    {
                        query: {
                            in: countIn,
                            ...toQuery(draft, defaultSort),
                        },
                    },
                ),
                {
                    headers: { Accept: 'application/json' },
                    signal: controller.signal,
                },
            )
                .then((r) => (r.ok ? r.json() : null))
                .then((body: { count: number } | null) => {
                    setCount(body ? body.count : null);
                    setCounting(false);
                })
                .catch((e: unknown) => {
                    if ((e as Error).name !== 'AbortError') {
                        setCount(null);
                        setCounting(false);
                    }
                });
        }, 250);

        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [draft, countIn, defaultSort, locale]);

    const toggle = <T,>(list: T[], value: T): T[] =>
        list.includes(value)
            ? list.filter((v) => v !== value)
            : [...list, value];
    const currency = shell?.display.currency ?? '';

    return (
        <SheetContent
            side="bottom"
            title={t('store.filter.title')}
            closeLabel={t('store.filter.close')}
            footer={
                <div className="flex items-center gap-3">
                    <Button
                        type="button"
                        variant="text"
                        className="px-2"
                        onClick={() => setDraft(cleared(draft))}
                    >
                        {t('store.filter.reset')}
                    </Button>
                    <Button
                        type="button"
                        className="flex-1"
                        // aria-disabled (not disabled): focus stays on the button
                        aria-disabled={count === 0 || counting}
                        aria-busy={counting}
                        onClick={() => {
                            if (count !== 0 && !counting) {
                                onApply(draft);
                            }
                        }}
                    >
                        {count === 0
                            ? t('store.filter.apply_none')
                            : count === null
                              ? t('store.filter.apply_plain')
                              : t('store.filter.apply', {
                                    count: format.number(count),
                                })}
                    </Button>
                    {/* the new count is announced politely (outside the button) */}
                    <span className="sr-only" aria-live="polite">
                        {counting
                            ? ''
                            : count === 0
                              ? t('store.filter.apply_none')
                              : count !== null
                                ? t('store.listing.count', {
                                      count: format.number(count),
                                  })
                                : ''}
                    </span>
                </div>
            }
        >
            <div className="grid gap-7 px-4 py-5 lg:px-6">
                {(facets?.genders.length ?? 0) > 1 && (
                    <fieldset>
                        <legend className={legend}>
                            {t('store.product.gender')}
                        </legend>
                        <div className="flex flex-wrap gap-2">
                            {facets?.genders.map((g) => (
                                // gender coding: the chip carries the gender's line + text
                                <span
                                    key={g}
                                    data-gender={g}
                                    className="contents"
                                >
                                    <Chip
                                        pressed={draft.gender === g}
                                        gender
                                        onClick={() =>
                                            setDraft({
                                                ...draft,
                                                gender:
                                                    draft.gender === g
                                                        ? null
                                                        : g,
                                            })
                                        }
                                    >
                                        {t(
                                            `store.collections.${g}` as MessageKey,
                                        )}
                                    </Chip>
                                </span>
                            ))}
                        </div>
                    </fieldset>
                )}
                {!hideCategories && (facets?.categories.length ?? 0) > 1 && (
                    <fieldset>
                        <legend className={legend}>
                            {t('store.filter.category')}
                        </legend>
                        <div className="flex flex-wrap gap-2">
                            {facets?.categories.map((c) => (
                                <Chip
                                    key={c.slug}
                                    pressed={draft.category === c.slug}
                                    onClick={() =>
                                        setDraft({
                                            ...draft,
                                            category:
                                                draft.category === c.slug
                                                    ? null
                                                    : c.slug,
                                        })
                                    }
                                >
                                    {c.name}
                                </Chip>
                            ))}
                        </div>
                    </fieldset>
                )}

                {!hideBrands && (facets?.brands.length ?? 0) > 1 && (
                    <fieldset>
                        <legend className={legend}>
                            {t('store.filter.brand')}
                        </legend>
                        <div className="grid">
                            {facets?.brands.map((b) => (
                                <Checkbox
                                    key={b.slug}
                                    checked={draft.brands.includes(b.slug)}
                                    onCheckedChange={() =>
                                        setDraft({
                                            ...draft,
                                            brands: toggle(
                                                draft.brands,
                                                b.slug,
                                            ),
                                        })
                                    }
                                    label={
                                        <span className="flex items-baseline gap-2">
                                            <bdi>{b.name}</bdi>
                                            <span className="price text-sm text-ink-600">
                                                {format.number(b.count)}
                                            </span>
                                        </span>
                                    }
                                />
                            ))}
                        </div>
                    </fieldset>
                )}

                {facets?.price && (
                    <fieldset>
                        <legend className={legend}>
                            {t('store.filter.price', { currency })}
                        </legend>
                        <div className="grid grid-cols-2 gap-3">
                            {(['min', 'max'] as const).map((key) => (
                                <label key={key} className="grid gap-1">
                                    <span className="text-sm text-ink-600">
                                        {t(
                                            key === 'min'
                                                ? 'store.filter.price_min'
                                                : 'store.filter.price_max',
                                        )}
                                    </span>
                                    <Input
                                        inputMode="numeric"
                                        autoComplete="off"
                                        dir="ltr"
                                        className="text-start price"
                                        placeholder={format.number(
                                            facets.price![key],
                                        )}
                                        value={
                                            draft[key] === null
                                                ? ''
                                                : String(draft[key])
                                        }
                                        onChange={(e) =>
                                            setDraft({
                                                ...draft,
                                                [key]: parseAmount(
                                                    e.target.value,
                                                ),
                                            })
                                        }
                                    />
                                </label>
                            ))}
                        </div>
                    </fieldset>
                )}

                {(facets?.sizes.length ?? 0) > 0 && (
                    <fieldset>
                        <legend className={legend}>
                            {t('store.filter.size')}
                        </legend>
                        <div className="flex flex-wrap gap-2">
                            {facets?.sizes.map((ml) => (
                                <Chip
                                    key={ml}
                                    pressed={draft.sizes.includes(ml)}
                                    onClick={() =>
                                        setDraft({
                                            ...draft,
                                            sizes: toggle(draft.sizes, ml),
                                        })
                                    }
                                >
                                    <span className="price">
                                        {format.number(ml)}{' '}
                                        {t('store.size.unit')}
                                    </span>
                                </Chip>
                            ))}
                        </div>
                    </fieldset>
                )}

                <Checkbox
                    checked={draft.inStock}
                    onCheckedChange={(v) =>
                        setDraft({ ...draft, inStock: v === true })
                    }
                    label={t('store.filter.in_stock')}
                />
            </div>
        </SheetContent>
    );
}

/** A rectangular toggle chip (DESIGN §6: chips are rectangular). */
function Chip({
    pressed,
    onClick,
    children,
    gender = false,
}: {
    pressed: boolean;
    onClick: () => void;
    children: React.ReactNode;
    /** inside a data-gender scope: the gender's line and field colours */
    gender?: boolean;
}) {
    return (
        <button
            type="button"
            aria-pressed={pressed}
            onClick={onClick}
            className={cn(
                'min-h-11 min-w-16 border px-4 text-sm outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-ink',
                gender
                    ? pressed
                        ? 'border-g-field bg-g-field text-ivory-50'
                        : 'border-g-line bg-g-tint text-ink-900'
                    : pressed
                      ? 'border-navy-900 bg-navy-900 text-ivory-50'
                      : 'border-ink-600 text-ink-900 hover:bg-ivory-100',
            )}
        >
            {children}
        </button>
    );
}
