// Product page header in the spine grid (DESIGN §4): gallery | spine | info.
// On mobile the spine folds into a 48px band between gallery and info.
import { usePage } from '@inertiajs/react';
import { HeartIcon, MinusIcon, PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { Monogram } from '@/components/brand/logo';
import { MiddotLabel } from '@/components/brand/middot-label';
import { PlaceholderBottle } from '@/components/brand/placeholder-bottle';
import type { DigitStyle } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import type { ProductFixture } from '@/lib/store-fixtures';
import { cn } from '@/lib/utils';
import { PriceBlock } from './price-block';
import { SizeSelector } from './size-selector';
import { Button } from './ui/button';

export function ProductHeader({
    product,
    digits = 'latin',
    stickyBar = 'sticky',
}: {
    product: ProductFixture;
    digits?: DigitStyle;
    /** 'static' renders the mobile bar in flow (design-lab previews and screenshots). */
    stickyBar?: 'sticky' | 'static';
}) {
    const t = useT();
    const { locale } = usePage().props;
    const firstAvailable =
        product.sizes.find((s) => s.inStock) ?? product.sizes[0];
    const [ml, setMl] = useState(firstAvailable.ml);
    const [qty, setQty] = useState(1);
    const [image, setImage] = useState(0);
    const size = product.sizes.find((s) => s.ml === ml) ?? firstAvailable;
    const name = product.name[locale];

    return (
        <section
            data-gender={product.gender}
            className="grid lg:grid-cols-[13fr_var(--spine)_13fr]"
        >
            {/* gallery */}
            <div className="grid gap-3 p-4 lg:p-10">
                <div
                    role="img"
                    aria-label={`${name} — ${t('store.product.image_n', { n: image + 1 })}`}
                    className="relative aspect-square border-t border-g-line bg-g-tint outline outline-1 -outline-offset-8 outline-g-line/50 lg:aspect-4/5"
                >
                    <PlaceholderBottle
                        shape={product.shape}
                        className="absolute inset-x-0 bottom-[6%] mx-auto h-[80%] w-auto text-g-field"
                    />
                    <span className="absolute start-3 bottom-2 text-xs text-ink-600">
                        {t('store.card.placeholder')}
                    </span>
                </div>
                <div
                    role="group"
                    aria-label={t('store.product.gallery')}
                    className="grid grid-cols-3 gap-3"
                >
                    {[0, 1, 2].map((i) => (
                        <button
                            key={i}
                            type="button"
                            aria-label={t('store.product.image_n', {
                                n: i + 1,
                            })}
                            aria-pressed={image === i}
                            onClick={() => setImage(i)}
                            className={cn(
                                'relative aspect-4/5 bg-g-tint outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-500',
                                image === i
                                    ? 'border-t-2 border-foil-ink'
                                    : 'border-t border-g-line',
                            )}
                        >
                            <PlaceholderBottle
                                shape={product.shape}
                                className="absolute inset-x-0 bottom-[8%] mx-auto h-[76%] w-auto text-g-field"
                            />
                        </button>
                    ))}
                </div>
            </div>

            {/* spine: vertical on desktop, a folded band on mobile */}
            <div className="relative grid h-12 place-items-center field-navy text-foil-500 lg:h-auto lg:place-items-start lg:justify-center lg:pt-10">
                <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-1/2 h-px bg-foil-500 opacity-60 lg:inset-x-auto lg:inset-y-0 lg:start-1/2 lg:h-auto lg:w-px"
                />
                <Monogram
                    title=""
                    className="relative h-7 w-auto bg-navy-900 px-2 lg:h-10 lg:px-0 lg:py-1"
                />
            </div>

            {/* info */}
            <div className="grid content-start gap-5 p-4 lg:p-10">
                <div className="grid gap-2">
                    <bdi
                        dir="ltr"
                        className="w-fit max-w-full label-caps text-sm text-ink-600"
                    >
                        {product.brand}
                    </bdi>
                    <h1 className="font-display text-3xl leading-tight text-ink-900 lg:text-4xl">
                        {name}
                    </h1>
                    <div className="flex flex-wrap items-center gap-3">
                        <MiddotLabel latin className="text-xs text-ink-900">
                            {product.concentration}
                        </MiddotLabel>
                        <span className="border border-g-line px-2 py-0.5 text-xs text-ink-900">
                            {t(`store.collections.${product.gender}`)}
                        </span>
                    </div>
                </div>

                <PriceBlock
                    price={size.price}
                    compareAt={size.compareAt}
                    digits={digits}
                    size="lg"
                />

                <SizeSelector
                    sizes={product.sizes}
                    value={ml}
                    onChange={setMl}
                    digits={digits}
                />

                <div className="flex flex-wrap items-end gap-3">
                    <div className="grid gap-2">
                        <span
                            id={`qty-${product.id}`}
                            className="text-sm font-medium text-ink-900"
                        >
                            {t('store.product.quantity')}
                        </span>
                        <div
                            role="group"
                            aria-labelledby={`qty-${product.id}`}
                            className="flex items-center border border-ink-600"
                        >
                            <button
                                type="button"
                                aria-label={t('store.product.decrease')}
                                onClick={() =>
                                    setQty((q) => Math.max(1, q - 1))
                                }
                                className="grid size-11 place-items-center outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-foil-500"
                            >
                                <MinusIcon className="size-4" />
                            </button>
                            <output
                                aria-live="polite"
                                className="w-10 text-center price"
                            >
                                {qty}
                            </output>
                            <button
                                type="button"
                                aria-label={t('store.product.increase')}
                                onClick={() =>
                                    setQty((q) => Math.min(10, q + 1))
                                }
                                className="grid size-11 place-items-center outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-foil-500"
                            >
                                <PlusIcon className="size-4" />
                            </button>
                        </div>
                    </div>
                    <Button className="min-w-48 flex-1 max-lg:hidden">
                        {t('store.product.add_to_cart')}
                    </Button>
                    <Button
                        variant="secondary"
                        aria-label={t('store.card.wishlist_add', { name })}
                        className="px-3.5"
                    >
                        <HeartIcon />
                    </Button>
                </div>

                <p className="text-sm text-ink-600">
                    {t('store.product.delivery')}
                </p>

                {product.notes && (
                    <dl className="grid gap-3 border-t border-sand-300 pt-5 text-sm">
                        {(
                            [
                                ['store.product.notes_top', product.notes.top],
                                [
                                    'store.product.notes_heart',
                                    product.notes.heart,
                                ],
                                [
                                    'store.product.notes_base',
                                    product.notes.base,
                                ],
                            ] as const
                        ).map(([key, notes]) => (
                            <div
                                key={key}
                                className="grid grid-cols-[8rem_1fr] gap-4"
                            >
                                <dt className="text-ink-600">{t(key)}</dt>
                                <dd className="text-ink-900">
                                    {notes.join('، ')}
                                </dd>
                            </div>
                        ))}
                    </dl>
                )}
            </div>
            {/* mobile: add-to-cart stays within thumb reach while the header is in view */}
            <div
                className={cn(
                    stickyBar === 'sticky'
                        ? 'sticky bottom-0 z-20'
                        : 'relative',
                    'flex items-center justify-between gap-4 border-t border-foil-500 bg-ivory-50 px-4 py-2 shadow-overlay lg:hidden',
                )}
            >
                <PriceBlock
                    price={size.price}
                    compareAt={size.compareAt}
                    digits={digits}
                />
                <Button className="min-h-12 flex-1">
                    {t('store.product.add_to_cart')}
                </Button>
            </div>
        </section>
    );
}
