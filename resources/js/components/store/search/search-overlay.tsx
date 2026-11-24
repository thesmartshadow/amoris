// The search overlay (P05): full screen on phones, a top panel from lg. Suggestions (perfumes +
// brands) arrive 200 ms after the last keystroke; Enter opens the full results page. A lazy chunk.
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Link, router, usePage } from '@inertiajs/react';
import { ArrowLeftIcon, SearchIcon, XIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { MiddotLabel } from '@/components/brand/middot-label';
import { PlaceholderBottle } from '@/components/brand/placeholder-bottle';
import type { BottleShape } from '@/components/brand/placeholder-bottle';
import { LATIN } from '@/components/store/store-card';
import { overlayMotion } from '@/components/store/ui/overlay';
import { useFormat } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import type { MessageKey } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { search } from '@/routes/store';
import { suggest } from '@/routes/store/search';
import type { Gender, Suggestions } from '@/types/store';
import { searchInputProps } from './search-input';

const EMPTY: Suggestions = { products: [], brands: [] };

const SHAPE: Record<Gender, BottleShape> = {
    men: 'column',
    women: 'flacon',
    unisex: 'facet',
};

const row =
    'flex min-h-14 items-center gap-3 px-4 outline-none hover:bg-ivory-100 focus-visible:bg-ivory-100 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foil-ink lg:px-6';

export default function SearchOverlay({
    open,
    onOpenChange,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const t = useT();
    const format = useFormat();
    const { locale } = usePage().props;
    const [q, setQ] = useState('');
    const [results, setResults] = useState<Suggestions>(EMPTY);
    const [loading, setLoading] = useState(false);
    const [failed, setFailed] = useState(false);
    const list = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const term = q.trim();

    useEffect(() => {
        if (term === '') {
            setResults(EMPTY);
            setLoading(false);

            return;
        }
        const controller = new AbortController();
        setLoading(true);
        const timer = window.setTimeout(() => {
            fetch(suggest.url({ locale }, { query: { q: term } }), {
                headers: { Accept: 'application/json' },
                signal: controller.signal,
            })
                .then((r) => {
                    if (!r.ok) {
                        throw new Error(`HTTP ${r.status}`);
                    }

                    return r.json() as Promise<Suggestions>;
                })
                .then((body) => {
                    setResults(body);
                    setFailed(false);
                    setLoading(false);
                })
                .catch((e: unknown) => {
                    // a newer keystroke aborted this request: not a failure
                    if ((e as Error).name !== 'AbortError') {
                        setResults(EMPTY);
                        setFailed(true);
                        setLoading(false);
                    }
                });
        }, 200);

        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [term, locale]);

    const close = () => onOpenChange(false);
    const all = search.url({ locale }, { query: { q: term } });
    const count = results.products.length + results.brands.length;

    return (
        <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
            <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay
                    className={cn(
                        'fixed inset-0 z-50 bg-ink-900/45',
                        overlayMotion.backdrop,
                    )}
                />
                <DialogPrimitive.Content
                    aria-describedby={undefined}
                    // the keyboard opens on the field (phones: not on the back button first)
                    onOpenAutoFocus={(e) => {
                        e.preventDefault();
                        input.current?.focus();
                    }}
                    className={cn(
                        'fixed inset-0 z-50 flex flex-col bg-ivory-50 pt-[env(safe-area-inset-top)] text-ink-900 outline-none lg:inset-x-0 lg:top-0 lg:bottom-auto lg:mx-auto lg:mt-[calc(5rem+1.5rem)] lg:max-h-[calc(100svh-9rem)] lg:max-w-2xl lg:border-t lg:border-t-foil-500 lg:shadow-overlay',
                        overlayMotion.dialog,
                    )}
                >
                    <DialogPrimitive.Title className="sr-only">
                        {t('store.search.label')}
                    </DialogPrimitive.Title>
                    <form
                        role="search"
                        className="flex items-center gap-1 border-b border-sand-300 ps-1 pe-1 lg:ps-3"
                        onSubmit={(e) => {
                            e.preventDefault();
                            if (term !== '') {
                                close();
                                router.visit(all);
                            }
                        }}
                    >
                        <DialogPrimitive.Close
                            aria-label={t('store.search.close')}
                            className="grid size-12 shrink-0 place-items-center outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-foil-ink lg:hidden"
                        >
                            {/* back toward the page: points to the start side, flips in RTL */}
                            <ArrowLeftIcon className="size-5 rtl:-scale-x-100" />
                        </DialogPrimitive.Close>
                        <SearchIcon
                            aria-hidden
                            className="hidden size-5 shrink-0 text-ink-600 lg:block"
                        />
                        <input
                            {...searchInputProps}
                            ref={input}
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'ArrowDown') {
                                    e.preventDefault();
                                    list.current
                                        ?.querySelector<HTMLElement>('a')
                                        ?.focus();
                                }
                            }}
                            aria-label={t('store.search.label')}
                            placeholder={t('store.search.placeholder')}
                            // P09 (a11y A3): a mixed Arabic/Latin query lays out by its own first
                            // strong letter; a visible foil focus line replaces the outline
                            dir="auto"
                            className="min-h-14 min-w-0 flex-1 bg-transparent px-2 text-base outline-none placeholder:text-ink-600 focus-visible:shadow-[inset_0_-2px_0_var(--color-foil-ink)] [&::-webkit-search-cancel-button]:hidden"
                        />
                        {q !== '' && (
                            <button
                                type="button"
                                aria-label={t('store.search.clear')}
                                onClick={() => {
                                    setQ('');
                                    input.current?.focus();
                                }}
                                // a word, not a second ×: the close button sits beside it on lg
                                className="inline-flex min-h-12 shrink-0 items-center px-3 text-sm text-ink-600 underline-offset-4 outline-none hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-foil-ink"
                            >
                                {t('store.search.clear_short')}
                            </button>
                        )}
                        <DialogPrimitive.Close
                            aria-label={t('store.search.close')}
                            className="hidden size-12 shrink-0 place-items-center outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-foil-ink lg:grid"
                        >
                            <XIcon className="size-5" />
                        </DialogPrimitive.Close>
                    </form>

                    <p className="sr-only" aria-live="polite">
                        {term === ''
                            ? ''
                            : loading
                              ? t('store.search.loading')
                              : failed
                                ? t('store.search.error')
                                : count === 0
                                  ? t('store.search.none', { q: term })
                                  : t('store.search.results_count', {
                                        count: format.number(count),
                                    })}
                    </p>

                    <div
                        ref={list}
                        className="flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]"
                        onKeyDown={(e) => {
                            if (
                                ![
                                    'ArrowDown',
                                    'ArrowUp',
                                    'Home',
                                    'End',
                                ].includes(e.key)
                            ) {
                                return;
                            }
                            const links = [
                                ...(list.current?.querySelectorAll<HTMLElement>(
                                    'a',
                                ) ?? []),
                            ];
                            const i = links.indexOf(
                                document.activeElement as HTMLElement,
                            );
                            e.preventDefault();
                            if (e.key === 'Home') {
                                links[0]?.focus();
                            } else if (e.key === 'End') {
                                links.at(-1)?.focus();
                            } else if (e.key === 'ArrowUp' && i <= 0) {
                                // above the first result: back to the field
                                input.current?.focus();
                            } else {
                                links[
                                    i + (e.key === 'ArrowDown' ? 1 : -1)
                                ]?.focus();
                            }
                        }}
                    >
                        {results.brands.length > 0 && (
                            <section className="py-2">
                                <h2 className="px-4 py-2 text-sm text-ink-600 lg:px-6">
                                    {t('store.search.brands')}
                                </h2>
                                <ul>
                                    {results.brands.map((b) => (
                                        <li key={b.href}>
                                            <Link
                                                href={b.href}
                                                onClick={close}
                                                className={row}
                                            >
                                                <bdi className="font-display text-lg">
                                                    {b.name}
                                                </bdi>
                                                {b.house && (
                                                    <span className="text-sm text-foil-ink">
                                                        {t(
                                                            'store.listing.house',
                                                        )}
                                                    </span>
                                                )}
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}
                        {results.products.length > 0 && (
                            <section className="border-t border-sand-300 py-2 first:border-t-0">
                                <h2 className="px-4 py-2 text-sm text-ink-600 lg:px-6">
                                    {t('store.search.products')}
                                </h2>
                                <ul>
                                    {results.products.map((p) => (
                                        <li key={p.id} data-gender={p.gender}>
                                            <Link
                                                href={p.href}
                                                onClick={close}
                                                className={row}
                                            >
                                                {/* gender coding: the tint swatch + the chip text */}
                                                <span
                                                    aria-hidden
                                                    className="grid size-11 shrink-0 place-items-center overflow-hidden border-t border-g-line bg-g-tint"
                                                >
                                                    {p.image ? (
                                                        <img
                                                            src={p.image.src}
                                                            alt=""
                                                            className="h-10 w-auto object-contain"
                                                        />
                                                    ) : (
                                                        // the same silhouette the card shows
                                                        <PlaceholderBottle
                                                            shape={
                                                                SHAPE[p.gender]
                                                            }
                                                            label=""
                                                            className="h-9 w-auto text-g-field"
                                                        />
                                                    )}
                                                </span>
                                                <span className="grid min-w-0 flex-1">
                                                    <span
                                                        className={cn(
                                                            'truncate text-xs text-ink-600',
                                                            LATIN.test(
                                                                p.brand,
                                                            ) && 'label-caps',
                                                        )}
                                                    >
                                                        <bdi
                                                            dir={
                                                                LATIN.test(
                                                                    p.brand,
                                                                )
                                                                    ? 'ltr'
                                                                    : 'auto'
                                                            }
                                                            lang={
                                                                LATIN.test(
                                                                    p.brand,
                                                                )
                                                                    ? 'en'
                                                                    : undefined
                                                            }
                                                        >
                                                            {p.brand}
                                                        </bdi>
                                                    </span>
                                                    <span className="truncate text-base">
                                                        <bdi>{p.name}</bdi>
                                                    </span>
                                                </span>
                                                <span className="grid shrink-0 justify-items-end gap-0.5">
                                                    {p.price !== null && (
                                                        <span className="price text-sm">
                                                            {format.price(
                                                                p.price,
                                                            )}
                                                        </span>
                                                    )}
                                                    <MiddotLabel className="text-xs text-ink-600">
                                                        {t(
                                                            `store.collections.${p.gender}` as MessageKey,
                                                        )}
                                                    </MiddotLabel>
                                                </span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}
                        {term !== '' && !loading && failed && (
                            <p className="px-4 py-8 text-base text-wine-900 lg:px-6">
                                {t('store.search.error')}
                            </p>
                        )}
                        {term !== '' && !loading && !failed && count === 0 && (
                            <p className="px-4 py-8 text-base text-ink-600 lg:px-6">
                                {t('store.search.none', { q: term })}
                            </p>
                        )}
                        {term !== '' && (
                            <Link
                                href={all}
                                onClick={close}
                                className={cn(
                                    row,
                                    'border-t border-sand-300 text-sm font-medium',
                                )}
                            >
                                <SearchIcon aria-hidden className="size-4" />
                                <bdi>
                                    {t('store.search.see_all', { q: term })}
                                </bdi>
                            </Link>
                        )}
                    </div>
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}
