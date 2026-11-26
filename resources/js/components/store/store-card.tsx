// Storefront product card — the approved P01c card (DESIGN §8 + §10 moment 4) on real data:
// ombré shoulder band by gender, foil sheen at 27° and image lift 1.03 on hover/focus, the
// choose-size bar revealed on hover/focus (always shown on touch), and the bottle keeping its
// view-transition-name into the product page. No fake commerce: until the cart (P07) and the
// wishlist (P06) exist, the bar opens the product page and the heart goes to sign-in.
import { Link } from '@inertiajs/react';
import { HeartIcon } from 'lucide-react';
import { useRef } from 'react';
import { MonogramFramed } from '@/components/brand/logo';
import { MiddotLabel } from '@/components/brand/middot-label';
import { PlaceholderBottle } from '@/components/brand/placeholder-bottle';
import type { BottleShape } from '@/components/brand/placeholder-bottle';
import { BottleStill } from '@/components/store/bottle-still';
import { PriceBlock } from '@/components/store/price-block';
import { useFormat } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import { useMotionSafe } from '@/lib/motion/experience';
import { useWishlistHeart } from '@/components/store/wishlist-heart';
import { cn } from '@/lib/utils';
import type { Gender, StoreCard as Card } from '@/types/store';

/** no Arabic letters: the brand prints in Latin caps (shared with the product page) */
export const LATIN = /^[^\u0600-\u06FF]*$/;

const SHAPE: Record<Gender, BottleShape> = {
    men: 'column',
    women: 'flacon',
    unisex: 'facet',
};

/** Shared name: the card's bottle and the product header's bottle morph into each other. */
export function bottleTransitionName(id: number): string {
    return `bottle-${id}`;
}

/**
 * Names must be unique on the page, and a product can appear twice (rail + collection):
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

/** The size shown on the card: the cheapest active size — the same value the listing filters
 *  and sorts by (`price_from`, P05), so a price-sorted grid reads sorted. */
export function shownSize(product: Card): Card['sizes'][number] | null {
    return product.sizes.length === 0
        ? null
        : product.sizes.reduce((a, b) => (b.price < a.price ? b : a));
}

// P10a-fixes D (lab): on the flat light tint the heart takes the field's colour (≥ 3:1)
const heartClass =
    'absolute end-1 top-1 z-10 grid size-11 place-items-center text-ivory-50 outline-none hover:text-foil-300 focus-visible:outline focus-visible:outline-1 focus-visible:outline-foil-500 in-data-[ombre=d]:text-g-field in-data-[ombre=d]:hover:text-foil-ink';

export function StoreCard({
    product,
    wide = false,
    eager = false,
    reloadOnHeart,
}: {
    product: Card;
    /** a rail's first card: two columns wide with the siblings' frame height and bottle scale */
    wide?: boolean;
    eager?: boolean;
    /** props to reload with the wishlist after a toggle (the wishlist page drops the card) */
    reloadOnHeart?: string[];
}) {
    const t = useT();
    const format = useFormat();
    const { reduced } = useMotionSafe();
    const morph = useRef<HTMLDivElement>(null);
    const shown = shownSize(product);
    // Arabic-Indic zero (٠) reads as a dot: that mode separates sizes with «،» (critic r2)
    const sizes = product.sizes
        .map((s) => format.number(s.ml))
        .join(format.digits === 'arabic_indic' ? '، ' : ' · ');
    // a guest signs in and comes back to this page; a customer's heart toggles in place
    const heart = useWishlistHeart(product);
    const bottle = cn(
        'relative h-full w-auto',
        !product.inStock && 'opacity-55',
    );

    return (
        <article
            data-gender={product.gender}
            className={cn(
                'group relative grid gap-3',
                wide
                    ? 'content-start lg:h-full lg:grid-rows-[1fr_auto]'
                    : 'content-start',
            )}
        >
            {/* frame + bar: the bar slides up over the frame's base on hover devices and sits
                below the image on touch (it never covers the bottle there) */}
            <div className="relative grid overflow-hidden [@media(hover:none)]:overflow-visible">
                <div
                    className={cn(
                        'foil-sheen relative overflow-hidden border-t border-g-line bg-g-tint ombre-soft outline outline-1 -outline-offset-8 outline-g-line/50',
                        wide
                            ? 'aspect-4/5 lg:aspect-auto lg:h-full lg:min-h-0'
                            : 'aspect-4/5',
                    )}
                >
                    <div
                        className="absolute inset-x-0 bottom-[7%] mx-auto flex h-[80%] justify-center transition-transform duration-(--dur-3) ease-out group-focus-within:scale-[1.03] group-hover:scale-[1.03] motion-reduce:transition-none"
                        style={{ transformOrigin: 'bottom center' }}
                    >
                        <div ref={morph} className="relative h-full">
                            {product.image ? (
                                <>
                                    {/* D (lab): photos stand on the same floor ellipse as the
                                        house bottle and the placeholders */}
                                    <svg
                                        aria-hidden
                                        viewBox="0 0 120 10"
                                        className="absolute inset-x-0 -bottom-[2%] hidden w-full text-g-field in-data-[ombre=d]:block"
                                    >
                                        <ellipse
                                            cx="60"
                                            cy="5"
                                            rx="46"
                                            ry="5"
                                            fill="currentColor"
                                            fillOpacity="0.14"
                                            // D (lab): a firmer floor under clear glass on a light tint
                                            className="in-data-[ombre=d]:[fill-opacity:0.24]"
                                        />
                                    </svg>
                                    <img
                                        src={product.image.src}
                                        srcSet={product.image.srcset}
                                        sizes="(min-width: 1024px) 22vw, 70vw"
                                        alt=""
                                        loading={eager ? 'eager' : 'lazy'}
                                        decoding="async"
                                        className={cn(bottle, 'object-contain')}
                                    />
                                </>
                            ) : product.house && product.gender !== 'unisex' ? (
                                <>
                                    {/* the placeholders' floor ellipse, so every image source
                                        stands on the same floor (critic r4d) */}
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
                                            // D (lab): a firmer floor under clear glass on a light tint
                                            className="in-data-[ombre=d]:[fill-opacity:0.24]"
                                        />
                                    </svg>
                                    <BottleStill
                                        side={product.gender}
                                        angle="front"
                                        sizes="200px"
                                        alt=""
                                        eager={eager}
                                        className={bottle}
                                    />
                                </>
                            ) : (
                                <PlaceholderBottle
                                    shape={SHAPE[product.gender]}
                                    label={t('store.card.placeholder')}
                                    className={cn(
                                        'h-full w-auto text-g-field',
                                        !product.inStock && 'opacity-55',
                                    )}
                                />
                            )}
                        </div>
                    </div>
                    {product.house && (
                        // the AMORIS house line: its own mark in the frame, not just a chip
                        <MonogramFramed
                            title=""
                            aria-hidden
                            className="absolute start-3 top-3 z-10 h-7 w-auto text-foil-500"
                        />
                    )}
                    {heart.signedIn ? (
                        <button
                            type="button"
                            aria-label={t(
                                heart.wished
                                    ? 'store.card.wishlist_remove'
                                    : 'store.card.wishlist_add',
                                { name: product.name },
                            )}
                            onClick={() => heart.toggle(reloadOnHeart)}
                            className={heartClass}
                        >
                            <HeartIcon
                                className={cn(
                                    'size-5',
                                    heart.wished && 'fill-current',
                                )}
                            />
                        </button>
                    ) : (
                        <Link
                            href={heart.signInHref}
                            aria-label={t('store.card.wishlist_sign_in', {
                                name: product.name,
                            })}
                            className={heartClass}
                        >
                            <HeartIcon className="size-5" />
                        </Link>
                    )}
                </div>
                {product.inStock && shown ? (
                    <Link
                        href={product.href}
                        viewTransition={!reduced}
                        onClick={() =>
                            nameForTransition(morph.current, product.id)
                        }
                        // the name's link already opens the product (one tab stop per
                        // destination): the bar is for pointers and touch
                        tabIndex={-1}
                        aria-hidden
                        className="absolute inset-x-0 bottom-0 z-10 grid min-h-11 translate-y-full place-items-center border-t border-foil-500 bg-g-fill px-3 text-sm text-ivory-50 transition-transform duration-(--dur-2) ease-out outline-none group-focus-within:translate-y-0 group-hover:translate-y-0 hover:bg-g-fill-hover focus-visible:translate-y-0 focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-4 focus-visible:outline-foil-500 motion-reduce:transition-none [@media(hover:none)]:static [@media(hover:none)]:translate-y-0"
                    >
                        {t('store.card.choose_size')}
                    </Link>
                ) : (
                    // sold out keeps the row (the grid stays aligned), disabled and labelled
                    <span
                        aria-hidden
                        className="absolute inset-x-0 bottom-0 z-10 grid min-h-11 translate-y-full place-items-center border-t border-g-line bg-ivory-100 px-3 text-sm text-wine-900 [@media(hover:none)]:static [@media(hover:none)]:translate-y-0"
                    >
                        {t('store.card.out_of_stock')}
                    </span>
                )}
            </div>

            <div className="grid gap-1">
                {/* Latin brands print like the packaging (tracked caps); Arabic is never tracked */}
                <p
                    className={cn(
                        'line-clamp-2 text-xs text-ink-600',
                        LATIN.test(product.brand) && 'label-caps',
                    )}
                >
                    <bdi
                        dir={LATIN.test(product.brand) ? 'ltr' : 'auto'}
                        lang={LATIN.test(product.brand) ? 'en' : undefined}
                    >
                        {product.brand}
                    </bdi>
                </p>
                <h3 className="line-clamp-2 font-display text-lg text-ink-900">
                    <Link
                        href={product.href}
                        viewTransition={!reduced}
                        onClick={() =>
                            nameForTransition(morph.current, product.id)
                        }
                        // on paper the ring is the dark foil (3:1)
                        className="outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-foil-ink"
                    >
                        <bdi>{product.name}</bdi>
                    </Link>
                </h3>
                <MiddotLabel latin className="text-[11px] text-ink-900">
                    {product.concentration}
                </MiddotLabel>
                <p className="text-sm text-ink-600">
                    {t('store.card.sizes', { sizes })}
                </p>
                {shown && (
                    <PriceBlock
                        price={shown.price}
                        compareAt={shown.compareAt}
                    />
                )}
                <div className="flex flex-wrap items-center justify-between gap-2">
                    {/* P06 step 0 (owner): "sold out" is seen once per card — in the bar,
                        which is aria-hidden, so here it stays for screen readers only */}
                    <span
                        className={cn(
                            'text-sm whitespace-nowrap',
                            product.inStock ? 'text-ink-600' : 'sr-only',
                        )}
                    >
                        {t(
                            product.inStock
                                ? 'store.card.in_stock'
                                : 'store.card.out_of_stock',
                        )}
                    </span>
                    <span className="flex flex-wrap justify-end gap-1.5">
                        {/* the AMORIS house line, distinguished in every listing (P05) */}
                        {product.house && (
                            <span className="border border-foil-ink px-2 py-0.5 text-xs text-foil-ink">
                                {t('store.card.house')}
                            </span>
                        )}
                        <span className="border border-g-line px-2 py-0.5 text-xs text-ink-900">
                            {t(`store.collections.${product.gender}`)}
                        </span>
                    </span>
                </div>
            </div>
        </article>
    );
}
