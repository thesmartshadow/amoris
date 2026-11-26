// A listing's paper body (P05): toolbar (count, sort, filter sheet, active filters), the card
// grid, and "show more" — a real link to `?page=n` (crawlers, no JS) that merges the next page
// in place when JavaScript runs (Inertia scroll prop). Filter and sort changes are visits to
// the same path with a new query: shareable, the back button works, no full-page flash.
import { InfiniteScroll, router, usePage } from '@inertiajs/react';
import { SlidersHorizontalIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { StoreCard } from '@/components/store/store-card';
import { Button } from '@/components/store/ui/button';
import { Overlay, OverlayTrigger } from '@/components/store/ui/overlay';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/store/ui/select';
import { useFormat } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import type { MessageKey } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { ListingFilters, ListingProps } from '@/types/store';
import { FilterSheet } from './filter-sheet';
import { activeCount, cleared, toQuery } from './listing-state';

/** the props a visit refreshes; `products` restarts from page 1 instead of merging */
const REFRESH = ['products', 'total', 'filters', 'seo', 'listing'];

export function ListingBody({
    listing,
    products,
    total,
    filters,
    facets,
    seo,
    headingId,
}: ListingProps & { headingId: string }) {
    const t = useT();
    const format = useFormat();
    const { url } = usePage();
    const [sheet, setSheet] = useState(false);
    const path = url.split('?')[0];

    const visit = (next: ListingFilters) => {
        setSheet(false);
        router.get(path, toQuery(next, listing.defaultSort), {
            only: REFRESH,
            reset: ['products'],
            preserveState: true,
            preserveScroll: false,
            // the control that was used may be gone: keyboard and screen readers continue at
            // the results (their heading), where the new count is read
            onSuccess: () =>
                document
                    .getElementById(headingId)
                    ?.focus({ preventScroll: true }),
        });
    };
    const on = activeCount(filters);
    const chips = activeChips(filters, facets, format.number, format.price, t);

    return (
        <section aria-labelledby={headingId} className="text-ink-900">
            <h2 id={headingId} tabIndex={-1} className="sr-only">
                {t('store.listing.products')}
            </h2>

            {/* toolbar: the count reads first; filter + sort sit together at the end */}
            <div className="mx-auto grid max-w-[1360px] grid-cols-2 items-center gap-3 border-b border-sand-300 pb-4 lg:flex lg:flex-wrap lg:gap-x-4">
                <p
                    className="col-span-2 text-sm text-ink-600 lg:me-auto"
                    aria-live="polite"
                >
                    {t('store.listing.count', { count: format.number(total) })}
                </p>
                <Overlay open={sheet} onOpenChange={setSheet}>
                    <OverlayTrigger asChild>
                        <Button
                            variant="secondary"
                            className="w-full min-w-11 px-4 lg:w-auto"
                            aria-label={
                                on > 0
                                    ? t('store.filter.active', {
                                          count: format.number(on),
                                      })
                                    : t('store.filter.open')
                            }
                        >
                            <SlidersHorizontalIcon aria-hidden />
                            <span aria-hidden>
                                {t('store.filter.open')}
                                {on > 0 && (
                                    <span className="ms-1.5 price text-foil-ink">
                                        {format.number(on)}
                                    </span>
                                )}
                            </span>
                        </Button>
                    </OverlayTrigger>
                    {sheet && (
                        <FilterSheet
                            filters={filters}
                            facets={facets}
                            defaultSort={listing.defaultSort}
                            countIn={listing.countIn}
                            total={total}
                            onApply={visit}
                            hideBrands={listing.kind === 'brand'}
                            hideCategories={listing.kind === 'category'}
                        />
                    )}
                </Overlay>
                <Select
                    value={filters.sort}
                    onValueChange={(sort) =>
                        visit({
                            ...filters,
                            sort: sort as ListingFilters['sort'],
                        })
                    }
                >
                    <SelectTrigger
                        // label in name: the visible value is part of it
                        aria-label={`${t('store.sort.label')}: ${t(`store.sort.${filters.sort}` as MessageKey)}`}
                        // on the page's own paper (P10a-fixes: a collection's tinted paper), like the filter button
                        className="w-full gap-3 bg-transparent lg:w-auto lg:min-w-44"
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent align="end">
                        {listing.sorts.map((s) => (
                            <SelectItem key={s} value={s}>
                                {t(`store.sort.${s}` as MessageKey)}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>

                {chips.length > 0 && (
                    <ul className="col-span-2 flex w-full flex-wrap gap-2">
                        {chips.map((chip) => (
                            <li key={chip.key}>
                                <button
                                    type="button"
                                    aria-label={t('store.listing.remove', {
                                        name: chip.label,
                                    })}
                                    onClick={() => visit(chip.remove())}
                                    className="inline-flex min-h-11 items-center gap-2 border border-ink-600 px-3 text-sm outline-none hover:border-foil-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-ink"
                                >
                                    <bdi>{chip.label}</bdi>
                                    <XIcon aria-hidden className="size-4" />
                                </button>
                            </li>
                        ))}
                        <li>
                            <Button
                                variant="text"
                                className="px-2"
                                onClick={() => visit(cleared(filters))}
                            >
                                {t('store.listing.clear')}
                            </Button>
                        </li>
                    </ul>
                )}
            </div>

            {products.data.length === 0 ? (
                <div className="mx-auto grid max-w-[1360px] justify-items-start gap-4 py-16">
                    <p className="max-w-[48ch] text-base text-ink-600">
                        {listing.kind === 'search' && filters.q !== ''
                            ? t('store.search.none', { q: filters.q })
                            : t('store.listing.empty')}
                    </p>
                    {on > 0 && (
                        <Button onClick={() => visit(cleared(filters))}>
                            {t('store.listing.clear')}
                        </Button>
                    )}
                </div>
            ) : (
                <InfiniteScroll
                    data="products"
                    manual
                    onlyNext
                    className="mx-auto mt-6 max-w-[1360px]"
                    itemsElement="#listing-items"
                    next={({ fetch, hasNext, loading }) =>
                        hasNext && seo.next ? (
                            <div className="mt-12 flex justify-center">
                                {/* a real link: crawlers and no-JS visitors get page n+1 */}
                                <a
                                    href={seo.next}
                                    rel="next"
                                    onClick={(e) => {
                                        // new tab / window: the browser follows the real link
                                        if (
                                            e.metaKey ||
                                            e.ctrlKey ||
                                            e.shiftKey ||
                                            e.button !== 0
                                        ) {
                                            return;
                                        }
                                        e.preventDefault();
                                        fetch();
                                    }}
                                    className={cn(
                                        'inline-flex min-h-11 items-center border border-ink-900 px-8 text-sm outline-none hover:border-foil-ink hover:text-foil-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-ink',
                                        loading && 'opacity-60',
                                    )}
                                >
                                    {t('store.listing.load_more')}
                                </a>
                            </div>
                        ) : null
                    }
                >
                    <ul
                        id="listing-items"
                        className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6"
                    >
                        {products.data.map((p, i) => (
                            <li key={p.id}>
                                <StoreCard product={p} eager={i < 2} />
                            </li>
                        ))}
                    </ul>
                </InfiniteScroll>
            )}
            {/* a page reached directly (?page=3) links back to the one before it */}
            {seo.prev && products.data.length > 0 && (
                <p className="mx-auto mt-6 max-w-[1360px] text-center">
                    <a
                        href={seo.prev}
                        rel="prev"
                        className="inline-flex min-h-11 items-center text-sm text-ink-600 underline-offset-4 outline-none hover:underline focus-visible:outline focus-visible:outline-1 focus-visible:outline-foil-ink"
                    >
                        {t('store.listing.previous_page')}
                    </a>
                </p>
            )}
        </section>
    );
}

type Chip = { key: string; label: string; remove: () => ListingFilters };

function activeChips(
    filters: ListingFilters,
    facets: ListingProps['facets'],
    number: (n: number) => string,
    price: (n: number) => string,
    t: ReturnType<typeof useT>,
): Chip[] {
    const chips: Chip[] = [];
    const base = filters;

    if (filters.gender) {
        chips.push({
            key: `g-${filters.gender}`,
            label: t(`store.collections.${filters.gender}` as MessageKey),
            remove: () => ({ ...base, gender: null }),
        });
    }
    if (filters.category) {
        chips.push({
            key: `c-${filters.category}`,
            label:
                facets?.categories.find((c) => c.slug === filters.category)
                    ?.name ?? filters.category,
            remove: () => ({ ...base, category: null }),
        });
    }
    for (const slug of filters.brands) {
        chips.push({
            key: `b-${slug}`,
            label: facets?.brands.find((b) => b.slug === slug)?.name ?? slug,
            remove: () => ({
                ...base,
                brands: base.brands.filter((b) => b !== slug),
            }),
        });
    }
    if (filters.min !== null || filters.max !== null) {
        chips.push({
            key: 'price',
            // words, not "… – …": read the same aloud and in both directions
            label: [
                filters.min !== null &&
                    t('store.filter.price_from', { price: price(filters.min) }),
                filters.max !== null &&
                    t('store.filter.price_to', { price: price(filters.max) }),
            ]
                .filter(Boolean)
                .join(' '),
            remove: () => ({ ...base, min: null, max: null }),
        });
    }
    for (const ml of filters.sizes) {
        chips.push({
            key: `s-${ml}`,
            label: `${number(ml)} ${t('store.size.unit')}`,
            remove: () => ({
                ...base,
                sizes: base.sizes.filter((s) => s !== ml),
            }),
        });
    }
    if (filters.inStock) {
        chips.push({
            key: 'stock',
            label: t('store.filter.in_stock'),
            remove: () => ({ ...base, inStock: false }),
        });
    }

    return chips;
}
