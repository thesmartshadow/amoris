// P01c product card (DESIGN §8 + §10 moment 4): ombré backdrop by gender, foil sheen at
// 27° on hover/focus, image lift 1.03, quick-add revealed on hover/focus (always shown
// on touch), add-to-cart flight, and a View Transition into the product page (the
// bottle image keeps its view-transition-name across the Inertia visit).
import { BrandName } from '@/components/store/brand-name';
import { Link, usePage } from '@inertiajs/react';
import { HeartIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { MiddotLabel } from '@/components/brand/middot-label';
import { PlaceholderBottle } from '@/components/brand/placeholder-bottle';
import { PriceBlock } from '@/components/store/price-block';
import { formatNumber } from '@/lib/format-price';
import { isHouse } from '@/lib/house-fixtures';
import type { HouseFixture } from '@/lib/house-fixtures';
import { useT } from '@/lib/i18n';
import { useMotionSafe } from '@/lib/motion/experience';
import type { ProductFixture } from '@/lib/store-fixtures';
import { cn } from '@/lib/utils';
import { useCart } from './cart-flight';
import { BottleStill } from './signature-hero';

export function productHref(locale: string, id: number): string {
    return `/${locale}/design-lab/signature/product/${id}`;
}

/** Shared name: the card's bottle and the product header's bottle morph into each other. */
export function bottleTransitionName(id: number): string {
    return `bottle-${id}`;
}

/**
 * Names must be unique on the page, and a product can appear twice (row + collection):
 * only the clicked instance gets the name, just before the visit starts.
 */
export function nameForTransition(el: HTMLElement | null, id: number): void {
    document
        .querySelectorAll<HTMLElement>('[data-vt-named]')
        .forEach((other) => {
            other.style.viewTransitionName = '';
            delete other.dataset.vtNamed;
        });
    if (el) {
        el.style.viewTransitionName = bottleTransitionName(id);
        el.dataset.vtNamed = '';
    }
}

export function SignatureCard({
    product,
    featured = false,
    wide = false,
}: {
    product: ProductFixture | HouseFixture;
    featured?: boolean;
    /** night lab rail (round 4d): spans two columns of a one-row rail but keeps the
     *  siblings' frame height, bottle scale and text, so frames and brand baselines align */
    wide?: boolean;
}) {
    const t = useT();
    const { locale } = usePage().props;
    const { reduced } = useMotionSafe();
    const cart = useCart();
    const art = useRef<HTMLDivElement>(null);
    const morph = useRef<HTMLDivElement>(null);
    const [wished, setWished] = useState(false);
    const name = product.name[locale];
    const available = product.sizes.filter((s) => s.inStock);
    const inStock = available.length > 0;
    const shown = (inStock ? available : product.sizes).reduce((a, b) =>
        b.price < a.price ? b : a,
    );
    const sizes = product.sizes
        .map((s) => formatNumber(s.ml, locale, 'latin'))
        .join(' · ');
    const house = isHouse(product);

    return (
        <article
            data-gender={product.gender}
            className={cn(
                'group relative grid gap-3',
                featured
                    ? 'h-full grid-rows-[1fr_auto]'
                    : wide
                      ? 'content-start lg:h-full lg:grid-rows-[1fr_auto]'
                      : 'content-start',
            )}
        >
            {/* frame + quick add: the bar slides up over the frame's base on hover devices,
                and sits below the image on touch (it never covers the bottle there) */}
            <div className="relative grid overflow-hidden [@media(hover:none)]:overflow-visible">
                <div
                    className={cn(
                        'foil-sheen relative overflow-hidden border-t border-g-line bg-g-tint ombre-soft outline outline-1 -outline-offset-8 outline-g-line/50',
                        featured
                            ? 'aspect-4/5 lg:aspect-auto lg:min-h-0'
                            : wide
                              ? 'aspect-4/5 lg:aspect-auto lg:h-full lg:min-h-0'
                              : 'aspect-4/5',
                    )}
                >
                    <div
                        ref={art}
                        className={cn(
                            'absolute inset-x-0 bottom-[7%] mx-auto flex justify-center transition-transform duration-(--dur-3) ease-out group-focus-within:scale-[1.03] group-hover:scale-[1.03] motion-reduce:transition-none',
                            featured ? 'h-[64%]' : 'h-[80%]',
                        )}
                        style={{ transformOrigin: 'bottom center' }}
                    >
                        <div ref={morph} className="relative h-full">
                            {house && (
                                // the placeholders' floor ellipse (same token, opacity, size),
                                // so every image source stands on the same floor (critic r4d)
                                <svg
                                    aria-hidden
                                    viewBox="0 0 120 10"
                                    className="absolute inset-x-0 -bottom-[2%] w-full text-g-field"
                                >
                                    <ellipse
                                        cx="60"
                                        cy="5"
                                        rx="46"
                                        ry="5"
                                        fill="currentColor"
                                        fillOpacity="0.14"
                                    />
                                </svg>
                            )}
                            {house ? (
                                <BottleStill
                                    side={product.gender}
                                    angle="front"
                                    sizes={featured ? '320px' : '200px'}
                                    alt=""
                                    className={cn(
                                        'relative h-full w-auto',
                                        !inStock && 'opacity-55',
                                    )}
                                />
                            ) : (
                                <PlaceholderBottle
                                    shape={product.shape}
                                    label={t('store.card.placeholder')}
                                    className={cn(
                                        'h-full w-auto text-g-field',
                                        !inStock && 'opacity-55',
                                    )}
                                />
                            )}
                        </div>
                    </div>
                    <button
                        type="button"
                        aria-pressed={wished}
                        aria-label={t('store.card.wishlist_add', { name })}
                        onClick={() => setWished((w) => !w)}
                        className="absolute end-1 top-1 z-10 grid size-11 place-items-center text-ivory-50 outline-none hover:text-foil-300 focus-visible:outline focus-visible:outline-1 focus-visible:outline-foil-500"
                    >
                        <HeartIcon
                            className={cn('size-5', wished && 'fill-current')}
                        />
                    </button>
                </div>
                {inStock ? (
                    // quick add: slides up from the frame's base on hover/focus; a row below on touch
                    <button
                        type="button"
                        onClick={() => cart.add(art.current, name)}
                        className="absolute inset-x-0 bottom-0 z-10 min-h-11 translate-y-full border-t border-foil-500 bg-navy-900 px-3 text-sm text-ivory-50 transition-transform duration-(--dur-2) ease-out outline-none group-focus-within:translate-y-0 group-hover:translate-y-0 hover:bg-navy-800 focus-visible:translate-y-0 focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-4 focus-visible:outline-foil-500 motion-reduce:transition-none [@media(hover:none)]:static [@media(hover:none)]:translate-y-0"
                    >
                        {t('store.card.quick_add', {
                            size: formatNumber(shown.ml, locale, 'latin'),
                        })}
                    </button>
                ) : (
                    // sold out keeps the row (the grid stays aligned), disabled and labelled
                    <button
                        type="button"
                        disabled
                        className="absolute inset-x-0 bottom-0 z-10 min-h-11 translate-y-full border-t border-g-line bg-ivory-100 px-3 text-sm text-wine-900 [@media(hover:none)]:static [@media(hover:none)]:translate-y-0"
                    >
                        {t('store.card.out_of_stock')}
                    </button>
                )}
            </div>

            <div className="grid gap-1">
                <p className="line-clamp-2 label-caps text-xs text-ink-600">
                    <BrandName name={product.brand} />
                </p>
                <h3
                    className={cn(
                        'line-clamp-2 font-display text-ink-900',
                        featured ? 'text-2xl lg:text-3xl' : 'text-lg',
                    )}
                >
                    <Link
                        href={productHref(locale, product.id)}
                        viewTransition={!reduced}
                        onClick={() =>
                            nameForTransition(morph.current, product.id)
                        }
                        className="outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:outline focus-visible:after:outline-1 focus-visible:after:outline-offset-2 focus-visible:after:outline-foil-500"
                    >
                        {name}
                    </Link>
                </h3>
                <MiddotLabel latin className="text-[11px] text-ink-900">
                    {product.concentration}
                </MiddotLabel>
                <p className="text-sm text-ink-600">
                    {t('store.card.sizes', { sizes })}
                </p>
                <PriceBlock
                    price={shown.price}
                    compareAt={shown.compareAt}
                    size={featured ? 'lg' : 'md'}
                />
                <div className="flex items-center justify-between gap-2">
                    <span
                        className={cn(
                            'text-sm',
                            inStock ? 'text-ink-600' : 'text-wine-900',
                        )}
                    >
                        {t(
                            inStock
                                ? 'store.card.in_stock'
                                : 'store.card.out_of_stock',
                        )}
                    </span>
                    <span className="border border-g-line px-2 py-0.5 text-xs text-ink-900">
                        {t(`store.collections.${product.gender}`)}
                    </span>
                </div>
            </div>
        </article>
    );
}
