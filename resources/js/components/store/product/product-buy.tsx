// Buying on the product page (SPEC §5, P05): the dieline size selector (sold-out sizes visible,
// disabled, labelled), price / old price / availability per size without a reload, quantity
// clamped to what the size allows (min(stock, the owner's per-line cap) — computed on the
// server), add to cart (the server validates and prices; nothing but the size and quantity is
// sent), the wishlist heart, and on phones a sticky bar in the thumb zone while the main button
// is off screen. A confirmed add flies the bottle to the bag (P08, lib/motion/cart-flight); the
// `amoris:cart-added` event stays for other listeners.
import { Link, useForm, usePage } from '@inertiajs/react';
import { HeartIcon, MinusIcon, PlusIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useShowAddedToast } from '@/components/store/cart-feedback';
import { PriceBlock } from '@/components/store/price-block';
import { SizeSelector } from '@/components/store/size-selector';
import { Button } from '@/components/store/ui/button';
import { useFormat } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import { flyToCart } from '@/lib/motion/cart-flight';
import { useMotionSafe } from '@/lib/motion/experience';
import { cn } from '@/lib/utils';
import { add } from '@/routes/store/cart';
import { useWishlistHeart } from '@/components/store/wishlist-heart';
import type { ProductDetail } from '@/types/store';

export const CART_ADDED_EVENT = 'amoris:cart-added';

export function ProductBuy({ product }: { product: ProductDetail }) {
    const t = useT();
    const format = useFormat();
    const page = usePage();
    const { locale } = page.props;
    const first =
        product.sizes.find((s) => s.inStock) ?? product.sizes[0] ?? null;
    const [ml, setMl] = useState(first?.ml ?? 0);
    const size = product.sizes.find((s) => s.ml === ml) ?? first;
    const max = size?.maxQty ?? 0;
    const form = useForm({ variant: size?.id ?? 0, qty: 1 });
    const showToast = useShowAddedToast();
    const main = useRef<HTMLButtonElement>(null);
    const [sticky, setSticky] = useState(false);
    const { reduced } = useMotionSafe();

    // a size change resets the quantity to what that size allows
    useEffect(() => {
        form.setData({ variant: size?.id ?? 0, qty: Math.min(1, max) || 1 });
        form.clearErrors();
        // eslint-disable-next-line react-hooks/exhaustive-deps -- reset per size only
    }, [ml]);

    // phones: the sticky bar shows while the main button is out of view — and never over the
    // footer (the page's end stays readable)
    useEffect(() => {
        const el = main.current;
        const footer = document.querySelector('body footer');
        if (!el || typeof IntersectionObserver === 'undefined') {
            return;
        }
        const seen = { main: true, footer: false };
        const observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    seen[entry.target === el ? 'main' : 'footer'] =
                        entry.isIntersecting;
                }
                setSticky(!seen.main && !seen.footer);
                // the fixed header covers the top of the viewport: under it counts as out of view
            },
            { rootMargin: '-96px 0px 0px 0px' },
        );
        observer.observe(el);
        if (footer) {
            observer.observe(footer);
        }

        return () => observer.disconnect();
    }, []);

    if (!size) {
        return null;
    }

    const qty = Math.min(Math.max(form.data.qty, 1), Math.max(max, 1));
    const canBuy = size.inStock && max > 0;
    const submit = (trigger: HTMLElement | null) => {
        if (!canBuy || form.processing) {
            return;
        }
        form.transform(() => ({ variant: size.id, qty }));
        form.post(add.url({ locale }), {
            preserveScroll: true,
            // Inertia calls onError (not this) when the server refuses the line
            onSuccess: () => {
                // the gallery's bottle in view (the slide on screen), else a small copy from the button
                const source =
                    [...document.querySelectorAll('[data-flight-source]')].find(
                        (el) => {
                            const r = el.getBoundingClientRect();

                            return r.right > 0 && r.left < window.innerWidth;
                        },
                    ) ?? null;
                void flyToCart({ source, trigger, reduced });
                showToast(product.name);
                window.dispatchEvent(
                    new CustomEvent(CART_ADDED_EVENT, {
                        detail: { productId: product.id, ml: size.ml, qty },
                    }),
                );
            },
        });
    };

    return (
        <div className="grid gap-6">
            <div className="grid gap-1">
                <PriceBlock
                    price={size.price}
                    compareAt={size.compareAt}
                    size="lg"
                />
                <p
                    className={cn(
                        'text-sm',
                        size.inStock ? 'text-ink-600' : 'text-wine-900',
                    )}
                    aria-live="polite"
                >
                    {t(
                        size.inStock
                            ? 'store.product.availability_in'
                            : 'store.product.availability_out',
                    )}
                </p>
            </div>

            {product.sizes.length > 0 && (
                <SizeSelector
                    sizes={product.sizes}
                    value={ml}
                    onChange={setMl}
                    digits={format.digits}
                />
            )}

            {!product.inStock && (
                <p className="text-base text-wine-900">
                    {t('store.product.sold_out_all')}
                </p>
            )}

            <div className="grid gap-2">
                <div className="flex items-stretch gap-3">
                    <fieldset
                        className="flex items-stretch border border-ink-600"
                        disabled={!canBuy}
                    >
                        <legend id="qty-label" className="sr-only">
                            {t('store.product.quantity')}
                        </legend>
                        <button
                            type="button"
                            aria-label={t('store.product.decrease')}
                            // aria-disabled, not disabled: focus stays on the button at the limit
                            aria-disabled={qty <= 1}
                            onClick={() =>
                                qty > 1 && form.setData('qty', qty - 1)
                            }
                            className="grid min-h-12 w-11 place-items-center outline-none focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-4 focus-visible:outline-foil-ink aria-disabled:text-ink-600/50"
                        >
                            <MinusIcon className="size-4" />
                        </button>
                        <output
                            aria-live="polite"
                            aria-labelledby="qty-label"
                            className="grid min-w-8 place-items-center price text-base"
                        >
                            {format.number(qty)}
                        </output>
                        <button
                            type="button"
                            aria-label={t('store.product.increase')}
                            aria-disabled={qty >= max}
                            onClick={() =>
                                qty < max && form.setData('qty', qty + 1)
                            }
                            className="grid min-h-12 w-11 place-items-center outline-none focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-4 focus-visible:outline-foil-ink aria-disabled:text-ink-600/50"
                        >
                            <PlusIcon className="size-4" />
                        </button>
                    </fieldset>
                    <Button
                        ref={main}
                        type="button"
                        className="min-h-12 min-w-0 flex-1 px-4 whitespace-normal"
                        disabled={!canBuy || form.processing}
                        aria-disabled={!canBuy}
                        onClick={(e) => submit(e.currentTarget)}
                    >
                        {form.processing
                            ? t('store.product.adding')
                            : t('store.product.add_to_cart')}
                    </Button>
                    <Wishlist product={product} />
                </div>
                {canBuy && max > 1 && (
                    <p className="text-sm text-ink-600">
                        {t('store.product.max_qty', { n: format.number(max) })}
                    </p>
                )}
                {form.errors && 'cart' in form.errors && (
                    <p role="alert" className="text-sm text-wine-900">
                        {(form.errors as Record<string, string>).cart}
                    </p>
                )}
            </div>

            {/* phones: the add button in the thumb zone while the main one is off screen */}
            {canBuy && (
                <div
                    aria-hidden={!sticky}
                    inert={!sticky}
                    className={cn(
                        'fixed inset-x-0 bottom-0 z-40 border-t border-foil-500 bg-ivory-50 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] text-ink-900 shadow-overlay transition-[opacity,translate] duration-(--dur-2) ease-out motion-reduce:transition-none lg:hidden',
                        sticky
                            ? 'translate-y-0 opacity-100'
                            : 'pointer-events-none translate-y-3 opacity-0',
                    )}
                >
                    <div className="flex items-center gap-3">
                        <div className="grid min-w-0 flex-1">
                            <span className="price text-base font-medium">
                                {format.price(size.price)}
                            </span>
                            <span className="truncate text-xs text-ink-600">
                                <bdi>{product.name}</bdi> ·{' '}
                                {format.number(size.ml)} {t('store.size.unit')}
                            </span>
                        </div>
                        <Button
                            type="button"
                            className="min-h-12 px-6"
                            disabled={form.processing}
                            onClick={(e) => submit(e.currentTarget)}
                        >
                            {form.processing
                                ? t('store.product.adding')
                                : t('store.product.add_to_cart')}
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
}

function Wishlist({ product }: { product: ProductDetail }) {
    const t = useT();
    const heart = useWishlistHeart(product);
    const cls =
        'grid min-h-12 w-12 shrink-0 place-items-center border border-ink-600 outline-none hover:border-foil-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-ink';

    if (!heart.signedIn) {
        // a guest signs in, then comes back to this very page (server-checked path)
        return (
            <Link
                href={heart.signInHref}
                aria-label={t('store.product.wishlist_sign_in')}
                className={cls}
            >
                <HeartIcon className="size-5" />
            </Link>
        );
    }

    return (
        <button
            type="button"
            aria-label={t(
                heart.wished
                    ? 'store.product.wishlist_remove'
                    : 'store.product.wishlist_add',
            )}
            onClick={() => heart.toggle()}
            className={cls}
        >
            <HeartIcon
                className={cn(
                    'size-5',
                    heart.wished && 'fill-wine-900 text-wine-900',
                )}
            />
        </button>
    );
}
