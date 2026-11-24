// Product gallery (SPEC §5, P05): swipe on phones (native scroll-snap, works in RTL), thumbnails
// and a zoom dialog from lg, arrow keys move between images, responsive AVIF + WebP (never the
// original upload). The first image keeps the card's view-transition name (card → product).
// The AMORIS house line without photos shows its three rendered stills.
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { ChevronLeftIcon, ChevronRightIcon, XIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { PlaceholderBottle } from '@/components/brand/placeholder-bottle';
import type { BottleShape } from '@/components/brand/placeholder-bottle';
import { stillSrc } from '@/components/store/bottle-still';
import { bottleTransitionName } from '@/components/store/store-card';
import { overlayMotion } from '@/components/store/ui/overlay';
import { useFormat } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import { useMotionSafe } from '@/lib/motion/experience';
import { cn } from '@/lib/utils';
import type { Gender, ProductDetail } from '@/types/store';

type Slide =
    | { kind: 'photo'; avif: string; webp: string | null; src: string }
    | { kind: 'still'; avif: string; webp: string; src: string }
    | { kind: 'placeholder' };

const SHAPE: Record<Gender, BottleShape> = {
    men: 'column',
    women: 'flacon',
    unisex: 'facet',
};

function slidesOf(product: ProductDetail): Slide[] {
    if (product.images.length > 0) {
        return product.images.map((image) => ({
            kind: 'photo',
            avif: image.avif.srcset,
            webp: image.webp?.srcset ?? null,
            src: image.webp?.src ?? image.avif.src,
        }));
    }
    if (product.brand.house && product.gender !== 'unisex') {
        const side = product.gender;

        return (['front', 'p32', 'm32'] as const).map((angle) => {
            const s = stillSrc(side, angle);

            return {
                kind: 'still',
                avif: s.avif,
                webp: s.webp,
                src: s.fallback,
            };
        });
    }

    return [{ kind: 'placeholder' }];
}

function Picture({
    slide,
    alt,
    sizes,
    eager,
    className,
}: {
    slide: Slide;
    alt: string;
    sizes: string;
    eager: boolean;
    className?: string;
}) {
    const t = useT();

    if (slide.kind === 'placeholder') {
        return (
            <PlaceholderBottle
                shape="flacon"
                label={t('store.card.placeholder')}
                className={cn('h-full w-auto text-g-field', className)}
            />
        );
    }

    return (
        <picture className="contents">
            <source type="image/avif" srcSet={slide.avif} sizes={sizes} />
            {slide.webp && (
                <source type="image/webp" srcSet={slide.webp} sizes={sizes} />
            )}
            <img
                src={slide.src}
                alt={alt}
                loading={eager ? 'eager' : 'lazy'}
                fetchPriority={eager ? 'high' : 'auto'}
                decoding={eager ? 'sync' : 'async'}
                draggable={false}
                className={cn('h-full w-auto object-contain', className)}
            />
        </picture>
    );
}

export function ProductGallery({
    product,
    alt,
}: {
    product: ProductDetail;
    /** product name + brand (+ size), DESIGN a11y rule */
    alt: string;
}) {
    const t = useT();
    const format = useFormat();
    const slides = slidesOf(product);
    const shape = SHAPE[product.gender];
    const [index, setIndex] = useState(0);
    const [zoom, setZoom] = useState(false);
    const track = useRef<HTMLDivElement>(null);
    const items = useRef<(HTMLDivElement | null)[]>([]);

    // which slide is centred in the swipe track
    useEffect(() => {
        const root = track.current;
        if (!root || typeof IntersectionObserver === 'undefined') {
            return;
        }
        const observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (entry.isIntersecting) {
                        setIndex(
                            Number((entry.target as HTMLElement).dataset.index),
                        );
                    }
                }
            },
            { root, threshold: 0.6 },
        );
        items.current.forEach((el) => el && observer.observe(el));

        return () => observer.disconnect();
    }, [slides.length]);

    const { reduced } = useMotionSafe();
    const go = (i: number) => {
        const next = (i + slides.length) % slides.length;
        const root = track.current;
        const el = items.current[next];
        setIndex(next);
        if (!root || !el) {
            return;
        }
        // scroll the track only (never the page). RTL scrollLeft runs 0 → negative, so the
        // physical offset is shifted by the overflow there.
        const rtl = getComputedStyle(root).direction === 'rtl';
        root.scrollTo({
            left:
                el.offsetLeft - (rtl ? root.scrollWidth - root.clientWidth : 0),
            behavior: reduced ? 'auto' : 'smooth',
        });
    };
    const onKey = (e: KeyboardEvent) => {
        const rtl = document.documentElement.dir === 'rtl';
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            // the arrow that points to the next image in reading order
            const forward = (e.key === 'ArrowLeft') === rtl;
            go(index + (forward ? 1 : -1));
        }
    };
    const many = slides.length > 1;
    const sizes = '(min-width: 1024px) 40vw, 100vw';

    return (
        <div
            role="region"
            aria-roledescription="carousel"
            aria-label={t('store.product.gallery')}
            onKeyDown={onKey}
            className="grid gap-3"
        >
            <div
                ref={track}
                className="relative flex snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overscroll-x-contain [&::-webkit-scrollbar]:hidden"
            >
                {slides.map((slide, i) => (
                    <div
                        key={i}
                        ref={(el) => {
                            items.current[i] = el;
                        }}
                        data-index={i}
                        role="group"
                        aria-roledescription="slide"
                        aria-label={t('store.product.image_of', {
                            n: format.number(i + 1),
                            total: format.number(slides.length),
                        })}
                        className="relative w-full shrink-0 snap-center"
                    >
                        <div className="relative aspect-square overflow-hidden border-t border-g-line bg-g-tint ombre-soft outline outline-1 -outline-offset-8 outline-g-line/50 sm:aspect-4/5 lg:aspect-auto lg:h-[min(72svh,46rem)]">
                            {/* the floor every bottle stands on, whatever the image source */}
                            <div
                                // the add-to-cart flight leaves from here (lib/motion/cart-flight)
                                data-flight-source=""
                                className="absolute inset-x-0 bottom-[7%] mx-auto flex h-[82%] justify-center"
                                style={
                                    i === 0
                                        ? {
                                              viewTransitionName:
                                                  bottleTransitionName(
                                                      product.id,
                                                  ),
                                          }
                                        : undefined
                                }
                            >
                                {slide.kind === 'placeholder' ? (
                                    <PlaceholderBottle
                                        shape={shape}
                                        label={t('store.card.placeholder')}
                                        className={cn(
                                            'h-full w-auto text-g-field',
                                            !product.inStock && 'opacity-55',
                                        )}
                                    />
                                ) : (
                                    <Picture
                                        slide={slide}
                                        // every slide is named: a swipe to image 2 is not silent
                                        alt={
                                            i === 0
                                                ? alt
                                                : `${alt} — ${t('store.product.image_of', { n: format.number(i + 1), total: format.number(slides.length) })}`
                                        }
                                        sizes={sizes}
                                        eager={i === 0}
                                        className={cn(
                                            !product.inStock && 'opacity-55',
                                        )}
                                    />
                                )}
                            </div>
                            {slide.kind !== 'placeholder' && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIndex(i);
                                        setZoom(true);
                                    }}
                                    aria-label={t('store.product.zoom', {
                                        n: format.number(i + 1),
                                    })}
                                    // the whole frame zooms on desktop; phones swipe instead
                                    className="absolute inset-0 hidden cursor-zoom-in outline-none focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-8 focus-visible:outline-foil-ink lg:block"
                                />
                            )}
                        </div>
                    </div>
                ))}
            </div>

            {many && (
                <p className="sr-only" aria-live="polite">
                    {t('store.product.image_of', {
                        n: format.number(index + 1),
                        total: format.number(slides.length),
                    })}
                </p>
            )}
            {many && (
                <div className="flex items-center justify-between gap-2">
                    {/* thumbnails double as the position indicator (no dot-only control) */}
                    <ul className="flex gap-2">
                        {slides.map((slide, i) => (
                            <li key={i}>
                                <button
                                    type="button"
                                    aria-label={t('store.product.show_image', {
                                        n: format.number(i + 1),
                                    })}
                                    aria-current={
                                        i === index ? 'true' : undefined
                                    }
                                    onClick={() => go(i)}
                                    className={cn(
                                        'grid h-14 w-11 place-items-center overflow-hidden border bg-g-tint outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foil-ink',
                                        i === index
                                            ? 'border-navy-900'
                                            : 'border-transparent',
                                    )}
                                >
                                    {slide.kind !== 'placeholder' && (
                                        <img
                                            src={slide.src}
                                            alt=""
                                            loading="lazy"
                                            className="h-12 w-auto object-contain"
                                        />
                                    )}
                                </button>
                            </li>
                        ))}
                    </ul>
                    <div className="hidden gap-1 lg:flex">
                        <button
                            type="button"
                            onClick={() => go(index - 1)}
                            aria-label={t('store.product.prev_image')}
                            className="grid size-11 place-items-center border border-ink-600 outline-none hover:border-foil-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-ink"
                        >
                            <ChevronLeftIcon className="size-5 rtl:-scale-x-100" />
                        </button>
                        <button
                            type="button"
                            onClick={() => go(index + 1)}
                            aria-label={t('store.product.next_image')}
                            className="grid size-11 place-items-center border border-ink-600 outline-none hover:border-foil-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-ink"
                        >
                            <ChevronRightIcon className="size-5 rtl:-scale-x-100" />
                        </button>
                    </div>
                </div>
            )}

            <DialogPrimitive.Root open={zoom} onOpenChange={setZoom}>
                <DialogPrimitive.Portal>
                    <DialogPrimitive.Overlay
                        className={cn(
                            'fixed inset-0 z-50 bg-ink-900/80',
                            overlayMotion.backdrop,
                        )}
                    />
                    <DialogPrimitive.Content
                        aria-describedby={undefined}
                        onKeyDown={onKey}
                        className={cn(
                            'fixed inset-4 z-50 grid place-items-center border-t border-foil-500 bg-ivory-50 outline-none lg:inset-10',
                            overlayMotion.dialog,
                        )}
                    >
                        <DialogPrimitive.Title className="sr-only">
                            {alt}
                        </DialogPrimitive.Title>
                        <div className="h-[calc(100%-2rem)]">
                            {slides[index] && (
                                <Picture
                                    slide={slides[index]}
                                    alt={alt}
                                    sizes="100vw"
                                    eager
                                />
                            )}
                        </div>
                        <DialogPrimitive.Close
                            aria-label={t('store.product.zoom_close')}
                            className="absolute end-2 top-2 grid size-11 place-items-center outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-foil-ink"
                        >
                            <XIcon className="size-5" />
                        </DialogPrimitive.Close>
                    </DialogPrimitive.Content>
                </DialogPrimitive.Portal>
            </DialogPrimitive.Root>
        </div>
    );
}
