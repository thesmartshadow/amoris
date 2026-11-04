// P01c — The Two Boxes as ombré fields with the AMORIS bottles (DESIGN §9).
// Desktop: hover/focus a box → it widens to 62% (clip-path on full-width layers +
// a transformed spine: zero layout shift), its bottle turns to face the viewer and
// steps forward, one light sweep crosses the glass, the other side recedes.
// Mobile: tap-to-expand or stacked scroll-snap (lab toggle), static stills only.
import { usePage } from '@inertiajs/react';
import { animate, motion, useMotionValue, useTransform } from 'motion/react';
import type { MotionValue } from 'motion/react';
import {
    lazy,
    Suspense,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import type { ComponentType, ReactNode } from 'react';
import { Monogram } from '@/components/brand/logo';
import { MiddotLabel } from '@/components/brand/middot-label';
import { Button } from '@/components/store/ui/button';
import { useIsClient, whenIdle } from '@/lib/client-only';
import { useT } from '@/lib/i18n';
import type { MessageKey } from '@/lib/i18n';
import { tween } from '@/lib/motion/tokens';
import { useMotionSafe } from '@/lib/motion/experience';
import { cn } from '@/lib/utils';
import { bottleSlot, SPLIT } from './hero-state';
import type { HeroState, Side } from './hero-state';
import type { HeroSize } from './three/hero-scene';
import type { GlassTier } from './three/materials';

type SceneProps = {
    state: HeroState;
    size: HeroSize;
    tier: GlassTier;
    pointer: { x: MotionValue<number>; y: MotionValue<number> };
    onReady: () => void;
    onSlow: () => void;
};
const Nothing: ComponentType<SceneProps> = () => null;
const HeroScene = lazy(() =>
    import.meta.env.SSR
        ? Promise.resolve({ default: Nothing })
        : import('./three/hero-scene'),
);

const copy: Record<
    Side,
    { title: MessageKey; body: MessageKey; cta: MessageKey; open: MessageKey }
> = {
    men: {
        title: 'store.hero.men_title',
        body: 'store.hero.men_body',
        cta: 'store.hero.browse_men',
        open: 'store.hero.open_men',
    },
    women: {
        title: 'store.hero.women_title',
        body: 'store.hero.women_body',
        cta: 'store.hero.browse_women',
        open: 'store.hero.open_women',
    },
};

/** Still geometry (scripts/brand/bottle_stills.py crop): bottle = 95.3% of the image height, base at 97.6%. */
const STILL = { aspect: 640 / 1560, bottle: 0.953, base: 0.976 };

export function stillSrc(side: Side, angle: 'front' | 'p32' | 'm32') {
    const base = `/images/amoris/bottle-${side}-${angle}`;

    return {
        avif: `${base}-320.avif 320w, ${base}-640.avif 640w`,
        webp: `${base}-320.webp 320w, ${base}-640.webp 640w`,
        fallback: `${base}-640.webp`,
    };
}

export function BottleStill({
    side,
    angle,
    sizes,
    className,
    alt = '',
    eager = false,
}: {
    side: Side;
    angle: 'front' | 'p32' | 'm32';
    sizes: string;
    className?: string;
    alt?: string;
    eager?: boolean;
}) {
    const src = stillSrc(side, angle);

    return (
        <picture>
            <source type="image/avif" srcSet={src.avif} sizes={sizes} />
            <source type="image/webp" srcSet={src.webp} sizes={sizes} />
            <img
                src={src.fallback}
                alt={alt}
                width={640}
                height={1560}
                decoding="async"
                loading={eager ? 'eager' : 'lazy'}
                fetchPriority={eager ? 'high' : 'auto'}
                className={className}
            />
        </picture>
    );
}

function useHeroState(rtl: boolean): HeroState {
    const split = useMotionValue<number>(SPLIT.rest);
    const rise = useMotionValue(1);
    const active = useMotionValue<Side | 'none'>('none');
    const sweep = useMotionValue(0);

    return useMemo(
        () => ({ split, rise, active, sweep, rtl }),
        [split, rise, active, sweep, rtl],
    );
}

function clipFor(side: Side, split: number, rtl: boolean): string {
    const share = side === 'men' ? split : 1 - split;
    const hidden = `${((1 - share) * 100).toFixed(3)}%`;
    const onLeft = (side === 'men') !== rtl;

    return onLeft ? `inset(0 ${hidden} 0 0)` : `inset(0 0 0 ${hidden})`;
}

/** 3D gate (DESIGN §11): desktop, WebGL2, ≥4 cores, no Save-Data, setting + motion allow it. */
function use3dGate(allow3d: boolean): { ok: boolean; tier: GlassTier } {
    const isClient = useIsClient();
    const [result, setResult] = useState<{ ok: boolean; tier: GlassTier }>({
        ok: false,
        tier: 'low',
    });

    useEffect(() => {
        if (!isClient || !allow3d) {
            setResult({ ok: false, tier: 'low' });

            return;
        }
        const wide = window.matchMedia('(min-width: 1024px)');
        const check = () => {
            const nav = navigator as Navigator & {
                connection?: { saveData?: boolean };
                deviceMemory?: number;
            };
            const gl = document.createElement('canvas').getContext('webgl2');
            const forced = new URLSearchParams(window.location.search).get(
                'tier',
            );
            const ok =
                wide.matches &&
                !!gl &&
                (navigator.hardwareConcurrency ?? 2) >= 4 &&
                !nav.connection?.saveData;
            const strong =
                (navigator.hardwareConcurrency ?? 2) >= 8 &&
                (nav.deviceMemory ?? 8) >= 8;
            gl?.getExtension('WEBGL_lose_context')?.loseContext();
            setResult({
                ok,
                tier:
                    forced === 'high' || forced === 'low'
                        ? forced
                        : strong
                          ? 'high'
                          : 'low',
            });
        };
        check();
        wide.addEventListener('change', check);

        return () => wide.removeEventListener('change', check);
    }, [isClient, allow3d]);

    return result;
}

function PanelCopy({ side, receding }: { side: Side; receding: boolean }) {
    const t = useT();
    const { locale } = usePage().props;

    return (
        <div
            className={cn(
                // clicks pass through the copy to the box's overlay link; only the CTA takes them
                'pointer-events-none grid content-start gap-4 text-ivory-50',
                // mirrored: each block hugs its box's outer edge, so the rest state is symmetric
                side === 'men'
                    ? 'justify-items-start text-start'
                    : 'justify-items-end text-start',
            )}
        >
            <MiddotLabel className="text-sm text-foil-500">
                {t(`store.collections.${side}`)}
            </MiddotLabel>
            <h2 className="font-display text-5xl font-medium text-balance">
                {t(copy[side].title)}
            </h2>
            <p className="max-w-sm text-base text-ivory-100">
                {t(copy[side].body)}
            </p>
            {/* receding never dims (AA): the CTA steps down to the bordered variant (§8) —
                a different variant, not opposing classes (the foil utility outranks bg-none) */}
            <Button
                asChild
                tone="field"
                variant={receding ? 'secondary' : 'primary'}
                className={cn(
                    'mt-2 px-8 focus-visible:outline-none',
                    receding && 'border-foil-500',
                )}
            >
                <a href={`/${locale}#${side}`} className="pointer-events-auto">
                    {t(copy[side].cta)}
                </a>
            </Button>
        </div>
    );
}

/** The spine = the box's fold: ink field, foil fold lines, tuck slots, «للجنسين», 01. */
function Spine({ className }: { className?: string }) {
    const t = useT();
    const { locale } = usePage().props;
    const slot =
        'absolute inset-x-[18%] h-10 border border-line-on-field opacity-60';

    return (
        <div
            data-gender="unisex"
            className={cn(
                'flex flex-col items-center justify-center gap-8 border-x border-foil-500/60 bg-ink-900 py-10 text-foil-500',
                className,
            )}
        >
            <span aria-hidden="true">
                <span className={`${slot} top-[14%]`} />
                <span className={`${slot} bottom-[12%]`} />
            </span>
            <Monogram
                title=""
                data-spine-monogram=""
                className="relative h-10 w-auto bg-ink-900 py-1"
            />
            <Button
                asChild
                tone="field"
                variant="secondary"
                className="relative z-10 w-[calc(100%+1.5rem)] border-foil-500 bg-ink-900 px-0"
            >
                <a
                    href={`/${locale}#unisex`}
                    aria-label={t('store.hero.browse_unisex')}
                >
                    {t('store.collections.unisex')}
                </a>
            </Button>
            <span
                lang="en"
                className="relative bg-ink-900 py-1 label-caps text-sm text-foil-500"
            >
                {t('store.hero.index')}
            </span>
        </div>
    );
}

/** Desktop stills: shown until the canvas is ready (and instead of it when 3D is off). */
function HeroStill({
    side,
    state,
    size,
}: {
    side: Side;
    state: HeroState;
    size: HeroSize;
}) {
    const baseHeight = size.height * 0.64; // the open size: the image is never upscaled
    const imgH = baseHeight / STILL.bottle;
    const imgW = imgH * STILL.aspect;
    const transform = useTransform(() => {
        const slot = bottleSlot(
            side,
            state.split.get(),
            size.width,
            size.height,
            size.spine,
            state.rtl,
        );
        const s = slot.height / baseHeight;
        const rise = (1 - state.rise.get()) * slot.height * 1.05;
        const x = slot.x - (imgW * s) / 2;
        const y = slot.baseY - STILL.base * imgH * s + rise;

        return `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${s.toFixed(4)})`;
    });
    const front = useTransform(() => {
        const slot = bottleSlot(
            side,
            state.split.get(),
            size.width,
            size.height,
            size.spine,
            state.rtl,
        );

        return Math.max(0, slot.emphasis);
    });
    const angled = useTransform(front, [0, 1], [1, 0]);
    // the start-side bottle in LTR turns to the physical right (p32), and so on
    const onLeft = (side === 'men') !== state.rtl;
    const measured = size.width > 0;
    // Server render + first paint: the rest position in container units (same maths as
    // bottleSlot at split 0.5), so the still can be the LCP image without waiting for
    // hydration. Rest: 0.52 H tall → image 54.57cqh × 22.39cqh, top 41.74cqh.
    const region = '(50cqw - var(--spine) / 2)';
    const rest = {
        width: '22.386cqh',
        height: '54.565cqh',
        top: '41.745cqh',
        left: onLeft
            ? `calc(0.75 * ${region} - 11.193cqh)`
            : `calc(100cqw - 0.75 * ${region} - 11.193cqh)`,
    };

    return (
        <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute origin-top-left will-change-transform"
            style={
                measured
                    ? {
                          transform,
                          width: imgW,
                          height: imgH,
                          // physical pixels from the left edge (bottleSlot's frame)
                          left: 0,
                          top: 0,
                          direction: 'ltr',
                      }
                    : { ...rest, direction: 'ltr' }
            }
        >
            <motion.div
                className="absolute inset-0"
                style={{ opacity: measured ? angled : 1 }}
            >
                <DesktopStill
                    side={side}
                    angle={onLeft ? 'p32' : 'm32'}
                    eager
                />
            </motion.div>
            <motion.div
                className="absolute inset-0"
                style={{ opacity: measured ? front : 0 }}
            >
                <DesktopStill side={side} angle="front" />
            </motion.div>
        </motion.div>
    );
}

/** Desktop-only still: the sources carry the media query, so phones never fetch it. */
function DesktopStill({
    side,
    angle,
    eager = false,
}: {
    side: Side;
    angle: 'front' | 'p32' | 'm32';
    eager?: boolean;
}) {
    const src = stillSrc(side, angle);
    const media = '(min-width: 1024px)';

    return (
        <picture>
            <source
                media={media}
                type="image/avif"
                srcSet={src.avif}
                sizes="320px"
            />
            <source
                media={media}
                type="image/webp"
                srcSet={src.webp}
                sizes="320px"
            />
            <img
                src={TRANSPARENT_PIXEL}
                alt=""
                width={640}
                height={1560}
                decoding="async"
                loading={eager ? 'eager' : 'lazy'}
                fetchPriority={eager ? 'high' : 'auto'}
                className="size-full"
            />
        </picture>
    );
}

const TRANSPARENT_PIXEL =
    'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/** true once html[data-intro] is gone (or was never set). */
function useIntroDone(): boolean {
    const [done, setDone] = useState(false);

    useEffect(() => {
        const html = document.documentElement;
        const check = () => setDone(html.dataset.intro !== 'pending');
        check();
        const mo = new MutationObserver(check);
        mo.observe(html, { attributes: true, attributeFilter: ['data-intro'] });

        return () => mo.disconnect();
    }, []);

    return done;
}

function useElementSize<T extends HTMLElement>(): [
    React.RefObject<T | null>,
    HeroSize,
] {
    const ref = useRef<T>(null);
    const [size, setSize] = useState<HeroSize>({
        width: 0,
        height: 0,
        spine: 0,
    });

    useEffect(() => {
        const el = ref.current;
        if (!el) {
            return;
        }
        const measure = () => {
            setSize({
                width: el.clientWidth,
                height: el.clientHeight,
                spine:
                    el.querySelector<HTMLElement>('[data-spine]')
                        ?.offsetWidth ?? 0,
            });
        };
        measure();
        const ro = new ResizeObserver(measure);
        ro.observe(el);

        return () => ro.disconnect();
    }, []);

    return [ref, size];
}

function DesktopHero({
    state,
    rise,
}: {
    state: HeroState;
    rise?: (state: HeroState) => void;
}) {
    const t = useT();
    const { locale } = usePage().props;
    const motionSafe = useMotionSafe();
    const [ref, size] = useElementSize<HTMLElement>();
    const gate = use3dGate(motionSafe.allow3d);
    const [tier, setTier] = useState<GlassTier>('low');
    const [mount3d, setMount3d] = useState(false);
    const [canvasReady, setCanvasReady] = useState(false);
    const [open, setOpen] = useState<Side | 'none'>('none');
    const closeTimer = useRef<number | null>(null);
    const pointerX = useMotionValue(0);
    const pointerY = useMotionValue(0);

    useEffect(() => setTier(gate.tier), [gate.tier]);

    // the 3D chunk loads only after first paint, when the main thread is idle, and never
    // during the intro (download + shader compile would land in the middle of it)
    const introDone = useIntroDone();
    useEffect(() => {
        if (!gate.ok) {
            setMount3d(false);
            setCanvasReady(false);

            return;
        }
        if (!introDone) {
            return;
        }

        return whenIdle(() => setMount3d(true));
    }, [gate.ok, introDone]);

    useEffect(() => rise?.(state), [rise, state]);

    const go = useCallback(
        (side: Side | 'none') => {
            if (closeTimer.current) {
                window.clearTimeout(closeTimer.current);
                closeTimer.current = null;
            }
            if (state.active.get() === side) {
                return;
            }
            state.active.set(side);
            setOpen(side);
            const target =
                side === 'none'
                    ? SPLIT.rest
                    : side === 'men'
                      ? SPLIT.open
                      : SPLIT.closed;
            if (motionSafe.reduced) {
                // reduced motion: no widening, no turning — the state still shows by focus/hover styles
                return;
            }
            animate(state.split, target, tween.surface);
            if (side !== 'none') {
                state.sweep.set(state.sweep.get() + 1);
            }
        },
        [state, motionSafe.reduced],
    );

    useEffect(() => {
        if (motionSafe.reduced) {
            state.split.jump(SPLIT.rest);
        }
    }, [motionSafe.reduced, state]);

    const closeSoon = () => {
        closeTimer.current = window.setTimeout(() => go('none'), 140);
    };

    const menClip = useTransform(() =>
        clipFor('men', state.split.get(), state.rtl),
    );
    const womenClip = useTransform(() =>
        clipFor('women', state.split.get(), state.rtl),
    );
    const spineX = useTransform(
        () =>
            `${((state.split.get() - 0.5) * (state.rtl ? -100 : 100)).toFixed(3)}cqw`,
    );

    const layer = (
        side: Side,
        children: ReactNode,
        clip: MotionValue<string>,
    ) => (
        <motion.div
            data-gender={side}
            className="absolute inset-0"
            style={{ clipPath: clip }}
            onPointerEnter={() => go(side)}
            onFocus={() => go(side)}
            onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    closeSoon();
                }
            }}
        >
            {/* the whole box is one link (a stretched ::after collided with the CTA's foil
                sheen, which also lives on ::after): a pointer-only twin of the CTA */}
            <a
                href={`/${locale}#${side}`}
                tabIndex={-1}
                aria-hidden="true"
                className="absolute inset-0"
            />
            {children}
        </motion.div>
    );

    return (
        <section
            ref={ref}
            aria-label={t('store.hero.collections')}
            className="[container-type:size] relative isolate hidden h-[clamp(36rem,calc(100svh-8.5rem),48rem)] overflow-hidden bg-ivory-50 lg:block"
            onPointerLeave={closeSoon}
            onPointerMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                pointerX.set(((e.clientX - r.left) / r.width) * 2 - 1);
                pointerY.set(((e.clientY - r.top) / r.height) * 2 - 1);
            }}
        >
            {/* 1 · ombré fields */}
            <motion.div
                data-gender="men"
                className="absolute inset-0 ombre"
                style={{ clipPath: menClip }}
            />
            <motion.div
                data-gender="women"
                className="absolute inset-0 ombre"
                style={{ clipPath: womenClip }}
            />

            {/* 2 · bottles: stills first (and instead of 3D), the canvas fades in over them */}
            <div
                className={cn(
                    'absolute inset-0 transition-opacity duration-(--dur-3) ease-out',
                    canvasReady && 'opacity-0',
                )}
            >
                <HeroStill side="men" state={state} size={size} />
                <HeroStill side="women" state={state} size={size} />
            </div>
            {mount3d && size.width > 0 && (
                <div
                    aria-hidden="true"
                    data-hero-canvas={tier}
                    className={cn(
                        'pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-(--dur-3) ease-out',
                        canvasReady && 'opacity-100',
                    )}
                >
                    <Suspense fallback={null}>
                        <HeroScene
                            key={tier}
                            state={state}
                            size={size}
                            tier={tier}
                            pointer={{ x: pointerX, y: pointerY }}
                            onReady={() => setCanvasReady(true)}
                            onSlow={() => {
                                setCanvasReady(false);
                                setTier('low');
                            }}
                        />
                    </Suspense>
                </div>
            )}

            {/* 3 · copy + links, clipped like the fields so each box is one target */}
            {layer(
                'men',
                <div className="pointer-events-none absolute inset-y-0 start-0 w-[min(26rem,calc(38cqw-var(--spine)/2-3rem))] p-12 pe-0">
                    <PanelCopy side="men" receding={open === 'women'} />
                </div>,
                menClip,
            )}
            {layer(
                'women',
                <div className="pointer-events-none absolute inset-y-0 end-0 w-[min(26rem,calc(38cqw-var(--spine)/2-3rem))] p-12 ps-0">
                    <PanelCopy side="women" receding={open === 'men'} />
                </div>,
                womenClip,
            )}

            {/* 4 · the spine travels with the fold */}
            <motion.div
                data-spine=""
                className="absolute inset-y-0 start-1/2 w-(--spine) -translate-x-1/2 rtl:translate-x-1/2"
                style={{ x: spineX }}
            >
                <Spine className="relative h-full" />
            </motion.div>
        </section>
    );
}

export type MobileVariant = 'tap' | 'snap';

function MobileTap({ state }: { state: HeroState }) {
    const t = useT();
    const { locale } = usePage().props;
    const { reduced } = useMotionSafe();
    const [open, setOpen] = useState<Side | 'none'>('none');
    const menClip = useTransform(() =>
        clipFor('men', state.split.get(), state.rtl),
    );
    const womenClip = useTransform(() =>
        clipFor('women', state.split.get(), state.rtl),
    );
    const seam = useTransform(
        () =>
            `${((state.split.get() - 0.5) * (state.rtl ? -100 : 100)).toFixed(3)}cqw`,
    );

    const toggle = (side: Side) => {
        const next = open === side ? 'none' : side;
        setOpen(next);
        state.active.set(next);
        const target =
            next === 'none'
                ? SPLIT.rest
                : next === 'men'
                  ? SPLIT.open
                  : SPLIT.closed;
        if (reduced) {
            state.split.jump(target);
        } else {
            animate(state.split, target, tween.surface);
        }
    };

    const panel = (side: Side, clip: MotionValue<string>) => {
        const isOpen = open === side;
        const onStart = side === 'men';

        return (
            <motion.div
                data-gender={side}
                className="absolute inset-0 ombre"
                style={{ clipPath: clip }}
            >
                <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-label={t(copy[side].open)}
                    onClick={() => toggle(side)}
                    className="absolute inset-0 outline-none focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-4 focus-visible:outline-foil-500"
                />
                <div
                    className={cn(
                        // sized to the closed share (38%), pinned to the outer edge: never cut by the clip
                        'pointer-events-none absolute inset-y-0 grid w-[38%] content-start gap-2 p-4 pe-2 text-ivory-50',
                        onStart ? 'start-0' : 'end-0',
                    )}
                >
                    <MiddotLabel className="text-sm text-foil-500">
                        {t(`store.collections.${side}`)}
                    </MiddotLabel>
                    <h2 className="font-display text-xl font-medium text-balance">
                        {t(copy[side].title)}
                    </h2>
                    <Button
                        asChild
                        tone="field"
                        // always there (critic r1): a collapsed box is one tap from its collection
                        className="pointer-events-auto mt-1 w-fit px-3 text-balance whitespace-normal"
                    >
                        <a href={`/${locale}#${side}`}>{t(copy[side].cta)}</a>
                    </Button>
                </div>
                <div
                    className={cn(
                        'pointer-events-none absolute bottom-3 w-[20%] max-w-24 transition-transform duration-(--dur-3) ease-out motion-reduce:transition-none',
                        onStart ? 'start-[7%]' : 'end-[7%]',
                        isOpen && 'scale-115',
                    )}
                    style={{ transformOrigin: 'bottom center' }}
                >
                    <BottleStill
                        side={side}
                        angle="front"
                        sizes="128px"
                        eager
                        className="h-auto w-full"
                    />
                </div>
            </motion.div>
        );
    };

    return (
        <section
            aria-label={t('store.hero.collections')}
            className="[container-type:inline-size] relative h-[24rem] overflow-hidden bg-ivory-50"
        >
            {panel('men', menClip)}
            {panel('women', womenClip)}
            <motion.span
                aria-hidden="true"
                className="absolute inset-y-0 start-1/2 w-px bg-foil-500/70"
                style={{ x: seam }}
            />
        </section>
    );
}

function MobileSnap() {
    const t = useT();
    const { locale } = usePage().props;

    useEffect(() => {
        const root = document.documentElement;
        const narrow = window.matchMedia('(max-width: 1023px)');
        const apply = () => {
            root.style.scrollSnapType = narrow.matches ? 'y proximity' : '';
        };
        apply();
        narrow.addEventListener('change', apply);

        return () => {
            narrow.removeEventListener('change', apply);
            root.style.scrollSnapType = '';
        };
    }, []);

    return (
        <div aria-label={t('store.hero.collections')} role="group">
            {(['men', 'women'] as const).map((side) => (
                <section
                    key={side}
                    data-gender={side}
                    className="relative grid min-h-[min(70svh,36rem)] snap-start grid-cols-[1fr_auto] items-end gap-2 overflow-hidden bg-ivory-50 ombre p-4 pb-0"
                >
                    <div className="grid content-start gap-3 self-start pt-4 text-ivory-50">
                        <MiddotLabel className="text-sm text-foil-500">
                            {t(`store.collections.${side}`)}
                        </MiddotLabel>
                        <h2 className="font-display text-3xl font-medium text-balance">
                            {t(copy[side].title)}
                        </h2>
                        <p className="text-base text-ivory-100">
                            {t(copy[side].body)}
                        </p>
                        <Button
                            asChild
                            tone="field"
                            className="mt-1 w-fit px-6"
                        >
                            <a href={`/${locale}#${side}`}>
                                {t(copy[side].cta)}
                            </a>
                        </Button>
                    </div>
                    <BottleStill
                        side={side}
                        angle={side === 'men' ? 'p32' : 'm32'}
                        sizes="160px"
                        eager={side === 'men'}
                        className="-mb-2 h-auto w-36 self-end"
                    />
                </section>
            ))}
        </div>
    );
}

/** The spine as a band below the boxes on mobile (DESIGN §4). */
function SpineBand() {
    const t = useT();
    const { locale } = usePage().props;

    return (
        <div
            data-gender="unisex"
            className="flex snap-start items-center justify-between gap-3 border-y border-foil-500/60 bg-ink-900 px-4 py-2 text-foil-500"
        >
            <Monogram title="" data-spine-monogram="" className="h-8 w-auto" />
            <Button
                asChild
                tone="field"
                variant="secondary"
                className="border-foil-500 px-4"
            >
                <a
                    href={`/${locale}#unisex`}
                    aria-label={t('store.hero.browse_unisex')}
                >
                    {t('store.collections.unisex')}
                </a>
            </Button>
            <span lang="en" className="label-caps text-sm">
                {t('store.hero.index')}
            </span>
        </div>
    );
}

export function SignatureHero({
    mobile = 'tap',
    onState,
}: {
    mobile?: MobileVariant;
    /** receives the shared state once (the intro drives `rise`) */
    onState?: (state: HeroState) => void;
}) {
    const t = useT();
    const { locale } = usePage().props;
    const desktop = useHeroState(locale === 'ar');
    const phone = useHeroState(locale === 'ar');

    return (
        <>
            <h1 className="sr-only">{t('store.hero.heading')}</h1>
            <DesktopHero state={desktop} rise={onState} />
            <div className="lg:hidden">
                {mobile === 'tap' ? (
                    <MobileTap state={phone} />
                ) : (
                    <MobileSnap />
                )}
                <SpineBand />
            </div>
        </>
    );
}
