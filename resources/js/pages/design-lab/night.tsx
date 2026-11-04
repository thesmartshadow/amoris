// P01d design lab: "AMORIS Night", the cinematic home experience
// (docs/design/STORYBOARD.md). The DOM is the content; the canvas is a fixed layer
// behind it, loaded after first paint, only on HIGH/MID tiers and without reduced motion.
// Lab switches: ?tier=high|mid|low · ?film=1 (replay S0 + S1) · ?film=0 · ?t=<s> (freeze
// the film at that time, for frame strips).
import { Head, router, usePage } from '@inertiajs/react';
import {
    lazy,
    Suspense,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import { flushSync } from 'react-dom';
import type { ComponentType, MouseEvent, PointerEvent } from 'react';
import type { BottleGender } from '@/components/signature/three/materials';
import { CartProvider, useCart } from '@/components/signature/cart-flight';
import { DevPanel } from '@/components/signature/dev-panel';
import { SectionOpener } from '@/components/signature/scroll-story';
import {
    productHref,
    SignatureCard,
} from '@/components/signature/signature-card';
import { monogram } from '@/components/brand/logo-paths';
import { SiteHeader } from '@/components/store/site-header';
import { ShoppingBagIcon } from 'lucide-react';
import { createNightStore } from '@/components/night/store';
import type { NightStore, NightTier } from '@/components/night/store';
import { perfConfig } from '@/components/night/perf/flags';
import { monitor } from '@/components/night/perf/monitor';
import { detectNightTier } from '@/components/night/tier';
import { useIsClient, whenIdle } from '@/lib/client-only';
import { houseProducts } from '@/lib/house-fixtures';
import { formatNumber, formatPrice } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import { products } from '@/lib/store-fixtures';
import { cn } from '@/lib/utils';
import { ExperienceProvider, useMotionSafe } from '@/lib/motion/experience';

declare global {
    interface Window {
        __nightStore?: NightStore;
        __nightFilm?: import('@/components/night/film-driver').Film;
    }
}

type SceneProps = { store: NightStore; tier: Exclude<NightTier, 'low'> };

const SEEN_KEY = 'amoris.night.seen';
/** a repeat visit in the session joins the film at the hinge (STORYBOARD S0) */
const REPEAT_START = 1.2;

const Nothing: ComponentType<SceneProps> = () => null;
let scenePromise: Promise<{ default: ComponentType<SceneProps> }> | null = null;
/** one import of the 3D chunk, shared by React.lazy and the S0 progress */
function loadScene() {
    if (import.meta.env.SSR) {
        return Promise.resolve({ default: Nothing });
    }
    scenePromise ??= import('@/components/night/three/night-scene');

    return scenePromise;
}
const NightScene = lazy(loadScene);
/** ?debug=1 (lab): the phone HUD + telemetry, never in the SSR bundle */
const PerfHud = lazy<ComponentType>(() =>
    import.meta.env.SSR
        ? Promise.resolve({ default: () => null })
        : import('@/components/night/perf/hud').then((m) => ({
              default: m.PerfHud,
          })),
);

function useQuery(): URLSearchParams {
    const { url } = usePage();

    return new URLSearchParams(url.split('?')[1] ?? '');
}

function useTier(forced: string | null): NightTier | null {
    const [tier, setTier] = useState<NightTier | null>(null);

    useEffect(() => {
        let alive = true;
        const detect = () => {
            void detectNightTier(forced).then((t) => alive && setTier(t));
        };
        // the S0 preloader needs the tier at once; otherwise wait for idle
        if (document.documentElement.dataset.night === 'preload') {
            detect();

            return () => {
                alive = false;
            };
        }
        const cancel = whenIdle(detect);

        return () => {
            alive = false;
            cancel();
        };
    }, [forced]);

    return tier;
}

/** Words as inline-blocks: the film reveals them one by one; Arabic letters are never split. */
function Words({ text }: { text: string }) {
    return text.split(' ').map((word, i) => (
        <span key={i}>
            {i > 0 && ' '}
            <span data-night-word="" className="inline-block">
                {word}
            </span>
        </span>
    ));
}

/** S0: the navy void with the monogram as a 6 % hairline guide; the filaments draw over it. */
function Cover({
    canvas,
    onSkip,
}: {
    canvas: React.Ref<HTMLCanvasElement>;
    onSkip: () => void;
}) {
    const t = useT();
    const [, , vbW, vbH] = monogram.viewBox.split(' ').map(Number);

    return (
        <div data-night-cover="" className="fixed inset-0 z-40 bg-navy-950">
            <svg
                aria-hidden
                viewBox={monogram.viewBox}
                className="absolute inset-0 m-auto h-[min(28vh,calc(40vw*var(--mono-ratio)))] text-ivory-50/6"
                style={{ ['--mono-ratio' as string]: vbH / vbW }}
            >
                <path
                    d={monogram.d}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1}
                    vectorEffect="non-scaling-stroke"
                />
            </svg>
            <canvas
                ref={canvas}
                aria-hidden
                className="absolute inset-0 size-full"
            />
            <button
                type="button"
                onClick={onSkip}
                // round 4: always visible (phones never focus it), in the thumb zone, clear of
                // the home indicator
                className="absolute end-4 bottom-[max(1rem,env(safe-area-inset-bottom))] min-h-11 px-4 text-sm text-ivory-50/80 underline-offset-4 outline-none hover:underline focus-visible:outline focus-visible:outline-1 focus-visible:outline-foil-500"
            >
                {t('lab.night.skip')}
            </button>
        </div>
    );
}

type Go = (
    e: MouseEvent<HTMLAnchorElement>,
    to: BottleGender | 'night',
) => void;

function World({
    gender,
    store,
    go,
}: {
    gender: BottleGender;
    store: NightStore;
    go: Go;
}) {
    const t = useT();
    const { locale } = usePage().props;

    return (
        <div
            data-gender={gender}
            className={cn(
                'relative flex flex-col justify-end gap-4 px-4 pb-8 lg:justify-between lg:px-12 lg:pt-28 lg:pb-14',
                // each world's text hugs its outer edge; the bottles own the middle
                gender === 'women' && 'items-end',
            )}
        >
            <h2
                className={cn(
                    'w-max max-w-[min(15rem,30vw)] font-display text-[clamp(1.25rem,2.8vw,2.5rem)] leading-[1.3] font-medium text-ivory-50 max-lg:max-w-[40vw]',
                    // each world's text aligns to its outer edge, so the two columns mirror
                    gender === 'women' ? 'text-end' : 'text-start',
                )}
            >
                <Words text={t(`lab.night.${gender}.title`)} />
            </h2>
            <a
                data-night-cue=""
                href={`/${locale}/design-lab/night/collection/${gender}`}
                onClick={(e) => go(e, gender)}
                onPointerEnter={(e) =>
                    router.prefetch(
                        e.currentTarget.href,
                        {},
                        { cacheFor: '30s' },
                    )
                }
                onFocus={() => {
                    store.focus = gender;
                    store.wake();
                }}
                onBlur={() => {
                    store.focus = null;
                    store.wake();
                }}
                className="inline-flex min-h-11 w-max items-center border border-foil-500 px-5 text-sm text-ivory-50 outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-foil-500 lg:px-7"
            >
                {t(`lab.night.${gender}.cta`)}
            </a>
        </div>
    );
}

/** The collection a pour lands on: its ombré header is drawn by the canvas (the pour
 *  becomes it); paper below. Shop surface: calm motion only. */
function Collection({
    gender,
    go,
    live,
}: {
    gender: BottleGender;
    go: Go;
    /** without a canvas (LOW / reduced) the header draws its own ombré over paper */
    live: boolean;
}) {
    const t = useT();
    const { locale } = usePage().props;
    const list = [
        ...houseProducts.filter((p) => p.gender === gender),
        ...products.filter((p) => p.gender === gender),
    ];

    return (
        <div data-gender={gender} className={cn(!live && 'bg-ivory-50')}>
            <header
                className={cn(
                    'flex h-[78svh] flex-col justify-end gap-4 px-4 pb-[30svh] lg:px-12',
                    !live && 'relative ombre',
                )}
            >
                {!live && (
                    <img
                        src={`/images/amoris/bottle-${gender}-front-640.avif`}
                        alt=""
                        width={640}
                        height={1280}
                        className="pointer-events-none absolute end-[8vw] bottom-[24svh] h-[46svh] w-auto max-lg:hidden"
                    />
                )}
                <a
                    href={`/${locale}/design-lab/night`}
                    onClick={(e) => go(e, 'night')}
                    className="inline-flex min-h-11 w-max items-center text-sm text-ivory-50 underline-offset-4 outline-none hover:underline focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-foil-500"
                >
                    {t('lab.night.back')}
                </a>
                <h1
                    tabIndex={-1}
                    data-night-title=""
                    className="max-w-[18ch] font-display text-[clamp(1.75rem,4vw,3.5rem)] leading-[1.25] font-medium text-ivory-50 outline-none"
                >
                    {t(`lab.night.${gender}.collection`)}
                </h1>
            </header>
            <section className="relative bg-ivory-50 px-4 pt-6 pb-24 text-ink-900 lg:px-12">
                <ul className="mx-auto grid max-w-[1360px] grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6">
                    {list.map((p) => (
                        <li key={p.id}>
                            <SignatureCard product={p} />
                        </li>
                    ))}
                </ul>
            </section>
        </div>
    );
}

const BRAND_LABEL =
    'font-label text-[0.6875rem] tracking-[0.24em] text-foil-500 uppercase'; // design-ok: latin-only brand label

/** S4 card on the field: the plinth is the picture; text on navy (SignatureCard is for paper). */
function NightCard({ product }: { product: (typeof houseProducts)[number] }) {
    const t = useT();
    const { locale } = usePage().props;
    const size = product.sizes[0];

    return (
        <article
            data-gender={product.gender}
            // §7 gender coding: the card takes its world's field, a --g-line top hairline and a
            // text chip (colour is never the only signal)
            className={cn(
                'relative grid gap-1 border border-t-2 border-line-on-field border-t-(--g-line) p-4 text-ivory-50',
                product.gender === 'women' ? 'bg-wine-950' : 'bg-navy-950',
            )}
        >
            <p className="text-xs text-ivory-50/80">
                ·{t(`store.collections.${product.gender}`)}·
            </p>
            {/* the Latin brand keeps its direction but aligns with the card's (RTL) start */}
            <p className={BRAND_LABEL}>
                <bdi lang="en" dir="ltr">
                    {product.brand}
                </bdi>
            </p>
            <h3 className="font-display text-lg leading-[1.4]">
                <a
                    href={productHref(locale, product.id)}
                    className="outline-none after:absolute after:inset-0 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-foil-500"
                >
                    {product.name[locale === 'ar' ? 'ar' : 'en']}
                </a>
            </h3>
            <p className="text-sm text-ivory-50/80">
                ·
                {t('lab.night.story.b.meta', {
                    size: formatNumber(size.ml, locale),
                })}
                ·
            </p>
            <p className="price text-base">{formatPrice(size.price, locale)}</p>
        </article>
    );
}

/** Round 4 (spec §3, store-readiness): the shop's first section sits right after the hero,
 *  one swipe away. A paper page that slides over the night; the canvas (fixed behind it)
 *  picks the story up again below. P03: a `bestsellers` home section. */
function Rail() {
    const t = useT();
    const { locale } = usePage().props;
    const [featured, ...rest] = [...houseProducts, ...products];

    return (
        <section
            aria-labelledby="night-rail"
            className="relative grid gap-8 bg-ivory-50 px-4 pt-14 pb-16 text-ink-900 lg:px-12 lg:py-20"
        >
            <div className="mx-auto grid w-full max-w-[1360px] gap-8">
                <SectionOpener
                    index={t('store.section.index')}
                    action={
                        <a
                            href={`/${locale}/design-lab/night/collection/men`}
                            className="inline-flex min-h-11 items-center text-sm underline-offset-4 outline-none hover:underline hover:decoration-foil-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-foil-500"
                        >
                            {t('store.section.view_all')}
                        </a>
                    }
                />
                <h2 id="night-rail" className="-mt-4 font-display text-3xl">
                    {t('lab.night.rail.title')}
                </h2>
                <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6">
                    <div className="col-span-2 grid lg:row-span-2">
                        <SignatureCard product={featured} featured />
                    </div>
                    {rest.slice(0, 4).map((p) => (
                        <SignatureCard key={p.id} product={p} />
                    ))}
                </div>
            </div>
        </section>
    );
}

/** Round 4: phones — once the hero has scrolled away, the two shop entries and the cart sit
 *  in the thumb zone (above the home indicator). Never covers the hero's own CTAs. */
function ThumbBar({ show, go }: { show: boolean; go: Go }) {
    const t = useT();
    const { locale } = usePage().props;
    const { count } = useCart();
    const link =
        'inline-flex min-h-11 flex-1 items-center justify-center border border-foil-500 px-3 text-sm text-ivory-50 outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-500';

    return (
        <nav
            aria-label={t('lab.night.bar.label')}
            inert={!show}
            className={cn(
                'fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-line-on-field bg-navy-950 px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] transition-transform duration-300 ease-(--ease-out) lg:hidden',
                show ? 'translate-y-0' : 'translate-y-full',
            )}
        >
            {(['men', 'women'] as const).map((g) => (
                <a
                    key={g}
                    href={`/${locale}/design-lab/night/collection/${g}`}
                    onClick={(e) => go(e, g)}
                    className={link}
                >
                    {t(`lab.night.${g}.cta`)}
                </a>
            ))}
            <a
                href={`/${locale}/cart`}
                aria-label={t('lab.night.bar.cart', {
                    count: formatNumber(count, locale),
                })}
                className="relative grid min-h-11 min-w-11 place-items-center text-ivory-50 outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-foil-500"
            >
                <ShoppingBagIcon aria-hidden className="size-5" />
                <span className="absolute -end-1 top-0 text-xs text-foil-500">
                    {formatNumber(count, locale)}
                </span>
            </a>
        </nav>
    );
}

/** S3 + S4 (STORYBOARD v3): transparent text over the fixed canvas; nothing pinned. Each
 *  chapter's text sits where its camera hold is (story progress → scroll). The notes are a
 *  real <dl>; on a live canvas the scene anchors each group to the monogram's feet / legs /
 *  apex, otherwise it stays in flow. */
function Story({
    store,
    live,
    storyGender,
    storyRef,
    collectionRef,
}: {
    store: NightStore;
    live: boolean;
    storyGender: BottleGender;
    storyRef: React.Ref<HTMLElement>;
    collectionRef: React.Ref<HTMLElement>;
}) {
    const t = useT();
    const { locale } = usePage().props;
    const lang = locale === 'ar' ? 'ar' : 'en';
    // the notes follow the story bottle; without a canvas the stills show the men's bottle,
    // so the notes must too (they are product facts, never mixed)
    const noteGender: BottleGender = live ? storyGender : 'men';
    const house =
        houseProducts.find((p) => p.gender === noteGender) ?? houseProducts[0];
    const size = formatNumber(50, locale);
    // phones: the chapter text sits on a solid navy band across the width, never on the
    // bottle's print (the 3D fills the narrow frame)
    // the notes are anchored to the 3D monogram on wide screens; on phones they stay in flow
    // inside the chapter's band (anchored labels collided with the band and the screen edge)
    const anchored =
        live &&
        typeof window !== 'undefined' &&
        window.matchMedia('(min-width: 1024px)').matches;
    const block = cn(
        'absolute max-w-[min(26rem,80vw)] px-4 max-lg:inset-x-0 max-lg:max-w-none max-lg:border-y max-lg:border-line-on-field max-lg:bg-navy-950 max-lg:py-5 lg:px-12',
        // LOW / reduced: a navy band with the chapter's still at a readable size
        !live &&
            'lg:max-w-[min(36rem,45vw)] lg:border lg:border-line-on-field lg:bg-navy-950 lg:p-6',
    );
    // LOW / reduced: no canvas — each chapter shows its still (rendered from the same camera keys)
    const still = (key: 'a' | 'b' | 'c' | 's4') =>
        live ? null : (
            <img
                src={`/images/amoris/night/story-${lang}-${key}.avif`}
                alt=""
                loading="lazy"
                decoding="async"
                width={1280}
                height={800}
                className="mb-4 aspect-[16/10] w-full border border-line-on-field object-cover"
            />
        );
    const heading =
        'mb-3 font-display text-[clamp(1.5rem,3vw,2.5rem)] leading-[1.3] font-medium';

    return (
        <>
            <section
                ref={storyRef}
                className="relative h-[320vh]"
                aria-labelledby="night-story-a"
            >
                <div className={cn(block, 'end-0 top-[16vh]')}>
                    {still('a')}
                    <h2 id="night-story-a" className={heading}>
                        {t('lab.night.story.a.title')}
                    </h2>
                    <p className="text-base leading-[1.8] text-ivory-50/90">
                        {t('lab.night.story.a.body')}
                    </p>
                </div>
                <div className={cn(block, 'start-0 top-[80vh]')}>
                    {still('b')}
                    <h2 className={heading}>{t('lab.night.story.b.title')}</h2>
                    <p className="text-base leading-[1.8] text-ivory-50/90">
                        {t('lab.night.story.b.body')}
                    </p>
                    <p className="mt-2 text-sm text-foil-500">
                        ·{t('lab.night.story.b.meta', { size })}·
                    </p>
                </div>
                <div
                    className={cn(
                        block,
                        // phones: below the monogram the notes build, never over it
                        'start-0 top-[160vh] max-lg:top-[215vh]',
                    )}
                >
                    {still('c')}
                    <h2 className={heading}>{t('lab.night.story.c.title')}</h2>
                    <p className="text-base leading-[1.8] text-ivory-50/90">
                        {t('lab.night.story.c.body')}
                    </p>
                    <dl
                        className={cn(
                            'mt-4 grid gap-2 text-sm',
                            anchored &&
                                'pointer-events-none fixed inset-0 z-10 m-0 block',
                        )}
                    >
                        {(['top', 'heart', 'base'] as const).map((key) => (
                            <div
                                key={key}
                                ref={(el) => {
                                    store.labels[key] = anchored ? el : null;
                                }}
                                // anchored: the scene writes physical px; the row reads term ·
                                // value in the page's direction and its leader touches the
                                // anchor (the anchors sit right of the frame in Arabic, left in
                                // English, so the English row is pulled left of its anchor)
                                style={
                                    anchored
                                        ? {
                                              position: 'absolute',
                                              top: 0,
                                              left: 0,
                                          }
                                        : undefined
                                }
                                className={cn(
                                    'flex items-baseline gap-2',
                                    anchored &&
                                        'opacity-0 will-change-transform',
                                    anchored &&
                                        locale !== 'ar' &&
                                        '-translate-x-full',
                                )}
                            >
                                <dt className="text-foil-500">
                                    {t(`lab.night.notes.${key}`)}
                                </dt>
                                <span aria-hidden className="text-foil-500">
                                    ·
                                </span>
                                <dd className="text-ivory-50">
                                    {house.houseNotes[lang][key].join(
                                        lang === 'ar' ? '، ' : ', ',
                                    )}
                                </dd>
                                {anchored && (
                                    <span
                                        aria-hidden
                                        className="h-px w-6 self-center bg-foil-500"
                                    />
                                )}
                            </div>
                        ))}
                    </dl>
                </div>
            </section>
            <section
                ref={collectionRef}
                className="relative h-[150vh]"
                aria-labelledby="night-collection"
            >
                <div className="absolute inset-x-0 top-[70vh] px-4 max-lg:border-y max-lg:border-line-on-field max-lg:bg-navy-950 max-lg:py-5 lg:px-12">
                    <div className="lg:mx-auto lg:max-w-4xl">{still('s4')}</div>
                    <div className="lg:ms-auto lg:max-w-[26ch]">
                        <h2 id="night-collection" className={heading}>
                            {t('lab.night.collection.title')}
                        </h2>
                        <p className="mb-8 text-base text-ivory-50/90">
                            {t('lab.night.collection.body', { size })}
                        </p>
                    </div>
                    <ul className="grid grid-cols-2 gap-4 lg:mx-auto lg:max-w-4xl lg:gap-[24vw]">
                        {houseProducts.map((p) => (
                            <li
                                key={p.id}
                                onPointerEnter={() => {
                                    store.plinth = p.gender;
                                    store.wake();
                                }}
                                onPointerLeave={() => {
                                    store.plinth = null;
                                    store.wake();
                                }}
                                onFocus={() => {
                                    store.plinth = p.gender;
                                    store.wake();
                                }}
                                onBlur={() => {
                                    store.plinth = null;
                                    store.wake();
                                }}
                                className={cn(
                                    p.gender === 'women' && 'col-start-2',
                                )}
                            >
                                <NightCard product={p} />
                            </li>
                        ))}
                    </ul>
                </div>
            </section>
        </>
    );
}

function Night() {
    const { locale, collection } = usePage<{ collection?: BottleGender }>()
        .props;
    const t = useT();
    const query = useQuery();
    const view: BottleGender | 'night' = collection ?? 'night';
    const [pourFrom, setPourFrom] = useState<BottleGender | 'night' | null>(
        null,
    );
    // the page a pour is bringing in stays under its cover (inert, clipped) until the reveal;
    // the page it is leaving is hidden at once (a fixed copy of it clips its words out)
    const arriving = pourFrom !== null && pourFrom !== view;
    const departing = pourFrom !== null && pourFrom === view;
    const main = useRef<HTMLElement>(null);
    const isClient = useIsClient();
    const { allow3d } = useMotionSafe();
    // a forced lab tier (?tier=) holds for the session, so visits keep it
    const forcedTier = (() => {
        const q = query.get('tier');
        if (typeof window === 'undefined') {
            return q;
        }
        try {
            if (q) {
                sessionStorage.setItem('amoris.night.tier', q);
            }

            return q ?? sessionStorage.getItem('amoris.night.tier');
        } catch {
            return q;
        }
    })();
    const tier = useTier(forcedTier);
    useEffect(() => {
        if (tier !== null) {
            monitor.tier = tier;
        }
    }, [tier]);
    const freezeAt = query.has('t') ? Number(query.get('t')) : null;
    const [store] = useState(() => {
        const s = createNightStore(locale === 'ar');
        if (typeof document !== 'undefined') {
            const state = document.documentElement.dataset.night;
            if (freezeAt !== null) {
                s.phase = 'unbox';
                s.film = freezeAt;
            } else if (state === 'preload' || state === 'film') {
                s.phase = 'unbox';
                s.film = state === 'film' ? REPEAT_START : 0;
            }
        }

        return s;
    });
    const hero = useRef<HTMLElement>(null);
    const canvas = useRef<HTMLCanvasElement>(null);
    const storyRef = useRef<HTMLElement>(null);
    const collectionRef = useRef<HTMLElement>(null);
    const [storyGender, setStoryGender] = useState<BottleGender>('men');
    const skipPreload = useRef<() => void>(() => undefined);
    // lab capture hook: frame strips set the film time directly (?t=)
    useEffect(() => {
        window.__nightStore = store;
    }, [store]);
    const last = useRef({ x: 0, t: 0 });
    const live = isClient && allow3d && tier !== null && tier !== 'low';

    // the film starts on the canvas's first complete frame; without a canvas the masks lift
    useEffect(() => {
        const root = document.documentElement;
        if (tier === null) {
            return;
        }
        if (freezeAt !== null) {
            // frame strips: the whole film (canvas + DOM) paused, seekable from the capture script
            let alive = true;
            store.onReady = () => {
                const el = hero.current;
                if (!alive || !el) {
                    return;
                }
                void import('@/components/night/film-driver').then(
                    ({ playFilm }) => {
                        if (alive) {
                            window.__nightFilm = playFilm(el, store, {
                                paused: true,
                            });
                            window.__nightFilm.seek(freezeAt);
                        }
                    },
                );
            };

            return () => {
                alive = false;
                window.__nightFilm?.kill();
            };
        }
        const state = root.dataset.night;
        const cover = document.querySelector<HTMLElement>('[data-night-cover]');
        /** S0 → S1: the 3D canvas already shows the stamp underneath; the cover fades out over it */
        const liftCover = (delay = 0) =>
            cover
                ?.animate([{ opacity: 1 }, { opacity: 0 }], {
                    duration: 450,
                    delay,
                    easing: 'cubic-bezier(.65,0,.35,1)',
                    fill: 'forwards',
                })
                .finished.then(() => cover.style.removeProperty('display'));
        if (!live || (state !== 'preload' && state !== 'film')) {
            // LOW / reduced: no film; a first visit still sees the monogram cover briefly
            if (state === 'preload' && cover) {
                cover.style.display = 'block';
                void liftCover(900);
            }
            delete root.dataset.night;
            // round 4: this effect re-runs when the tier resolves; on a collection it must
            // not reset the scene to the two worlds (a direct load showed the S2 rest)
            if (!store.pour) {
                store.phase = collection ? 'collection' : 'worlds';
                store.collection = collection ?? null;
            }
            store.wake();

            return;
        }
        let film: { kill: () => void } | null = null;
        let preloader: { destroy: () => void; skip: () => void } | null = null;
        let alive = true;
        const play = (startAt: number) => {
            const el = hero.current;
            if (!alive || !el) {
                return;
            }
            void import('@/components/night/film-driver').then(
                ({ playFilm }) => {
                    if (!alive) {
                        return;
                    }
                    film = playFilm(el, store, {
                        startAt,
                        text: startAt === 0,
                        onDone: () => {
                            try {
                                // returning visitors (any later session) get the short film
                                sessionStorage.setItem(SEEN_KEY, '1');
                                localStorage.setItem(SEEN_KEY, '1');
                            } catch {
                                // storage blocked: the film plays again next time
                            }
                        },
                    });
                },
            );
        };

        if (state === 'film') {
            store.onReady = () => play(REPEAT_START);
        } else {
            // S0: the filaments draw as the real assets arrive
            void import('@/components/night/preloader').then(
                ({ startPreloader }) => {
                    if (!alive || !canvas.current) {
                        return;
                    }
                    const pre = startPreloader(canvas.current, {
                        particles: tier === 'high' ? 2400 : 900,
                        halo: tier === 'high',
                        onDrawn: () => {
                            if (cover) {
                                cover.style.display = 'block';
                            }
                            play(0);
                            void liftCover()?.then(() => pre.destroy());
                        },
                    });
                    preloader = pre;
                    skipPreload.current = pre.skip;
                    void loadScene().then(() => pre.done('chunk'));
                    void document.fonts.ready.then(() => pre.done('fonts'));
                    store.onReady = () => pre.done('frame');
                    for (const e of [
                        'pointerdown',
                        'keydown',
                        'wheel',
                        'touchstart',
                    ] as const) {
                        window.addEventListener(e, pre.skip, {
                            once: true,
                            passive: true,
                        });
                    }
                },
            );
        }

        return () => {
            alive = false;
            store.onReady = () => {};
            film?.kill();
            preloader?.destroy();
        };
    }, [tier, live, freezeAt, store, collection]);

    const go: Go = (e, to) => {
        const href = e.currentTarget.href;
        e.preventDefault();
        if (!live) {
            router.visit(href);

            return;
        }
        viaPour.current = true;
        let arrived = () => {};
        const visited = new Promise<void>((resolve) => {
            arrived = resolve;
        });
        // the leaving page's words clip out on a fixed copy (the real DOM is replaced at once)
        const leaving = main.current?.cloneNode(true) as
            | HTMLElement
            | undefined;
        if (leaving) {
            leaving.setAttribute('aria-hidden', 'true');
            leaving.removeAttribute('style');
            leaving.style.cssText =
                'position:fixed;inset:0;z-index:20;pointer-events:none;overflow:hidden';
            document.body.append(leaving);
            window.setTimeout(() => leaving.remove(), 700);
        }
        // hide the leaving page (its copy clips out) before the next paint
        flushSync(() => setPourFrom(view));
        // the visit starts under the full cover (prefetched at rest, so it is instant): its
        // React render never stalls the falling front
        const visit = () =>
            router.visit(href, {
                preserveState: true,
                preserveScroll: false,
                onSuccess: () => arrived(),
            });
        void import('@/components/night/pour-driver').then(({ playPour }) =>
            playPour({
                store,
                to,
                leaving: leaving ?? null,
                visit,
                visited,
                onReveal: () => {
                    viaPour.current = false;
                    setPourFrom(null);
                    requestAnimationFrame(() =>
                        document
                            .querySelector<HTMLElement>(
                                to === 'night'
                                    ? '[data-gender] h2'
                                    : '[data-night-title]',
                            )
                            ?.focus({ preventScroll: true }),
                    );
                },
            }),
        );
    };

    // round 4: the phone thumb bar appears once the hero (and its own CTAs) has scrolled away
    const [heroGone, setHeroGone] = useState(false);
    useEffect(() => {
        const el = hero.current;
        if (!el || collection) {
            setHeroGone(false);

            return;
        }
        const io = new IntersectionObserver(
            ([entry]) => setHeroGone(entry.intersectionRatio < 0.15),
            { threshold: [0, 0.15, 0.5] },
        );
        io.observe(el);

        return () => io.disconnect();
    }, [collection]);

    // round 4: prefetch both collections once the hero has settled (touch never hovers,
    // so a hover-only prefetch left every phone pour waiting on the network)
    useEffect(() => {
        if (!live) {
            return;
        }
        const targets = collection
            ? [`/${locale}/design-lab/night`]
            : (['men', 'women'] as const).map(
                  (g) => `/${locale}/design-lab/night/collection/${g}`,
              );

        return whenIdle(() => {
            for (const url of targets) {
                router.prefetch(url, {}, { cacheFor: '5m' });
            }
        }, 4000);
    }, [live, collection, locale]);

    // round 4: back / forward between the night and a collection replays the pour's rise
    // (canvas) and the page rises in with it, instead of a hard cut. The driver is loaded
    // ahead, so the cover is up on the very frame the history page appears.
    const viaPour = useRef(false);
    const arrival = useRef<
        typeof import('@/components/night/pour-driver') | null
    >(null);
    useEffect(() => {
        if (!live) {
            return;
        }

        return whenIdle(() => {
            void import('@/components/night/pour-driver').then((m) => {
                arrival.current = m;
            });
        }, 5000);
    }, [live]);
    const shown = useRef(collection ?? 'night');
    useLayoutEffect(() => {
        const now = collection ?? 'night';
        if (shown.current === now) {
            return;
        }
        shown.current = now;
        if (viaPour.current || !live || !arrival.current) {
            return;
        }
        arrival.current.playArrival(store, now);
        main.current?.animate(
            [
                { clipPath: 'inset(100% 0 0 0)' },
                { clipPath: 'inset(0 0 -100vh 0)' },
            ],
            {
                duration: 700,
                delay: 150,
                // --ease-out (tokens.css)
                easing: 'cubic-bezier(0.2, 0.7, 0.1, 1)',
                fill: 'backwards',
            },
        );
    }, [collection, live, store]);

    // a collection reached without a pour (direct load, LOW, history): the scene shows it at rest
    useEffect(() => {
        if (store.pour) {
            return;
        }
        if (collection) {
            store.phase = 'collection';
            store.collection = collection;
        } else if (store.phase === 'collection') {
            store.phase = 'worlds';
            store.collection = null;
        }
        store.wake();
    }, [collection, store]);

    // S3/S4 scroll: Lenis + ScrollTrigger, only with a live canvas (no reduced motion, not LOW)
    useEffect(() => {
        if (
            !live ||
            collection ||
            !storyRef.current ||
            !collectionRef.current
        ) {
            return;
        }
        const story = storyRef.current;
        const coll = collectionRef.current;
        let stop: (() => void) | null = null;
        let alive = true;
        void import('@/components/night/scroll-driver').then(
            ({ startScroll }) => {
                if (alive) {
                    stop = startScroll(store, story, coll, hero.current);
                }
            },
        );

        return () => {
            alive = false;
            stop?.();
            store.story = 0;
            store.s4 = 0;
        };
    }, [live, collection, store]);

    const onPointerMove = (e: PointerEvent<HTMLElement>) => {
        const x = e.clientX / window.innerWidth;
        // the world under the pointer carries the reader through the story
        const pointed: BottleGender = x > 0.5 === store.rtl ? 'men' : 'women';
        if (pointed !== storyGender) {
            setStoryGender(pointed);
            store.storyGender = pointed;
            // round 4: a finger dragging the seam across feels the worlds change (Android;
            // iOS has no Vibration API, it degrades to nothing)
            if (e.pointerType === 'touch') {
                try {
                    navigator.vibrate?.(8);
                } catch {
                    // not allowed: no haptic
                }
            }
        }
        const now = performance.now();
        const dt = Math.max(1, now - last.current.t) / 1000;
        const vx = (x - last.current.x) / dt;
        last.current = { x, t: now };
        store.pointer = {
            x,
            y: 1 - e.clientY / window.innerHeight,
            vx: Math.max(-3, Math.min(3, vx)),
            t: now,
        };
        store.wake();
    };

    return (
        <div className="min-h-screen bg-navy-950 text-ivory-50">
            {/* LCP: the S2 rest frame rendered from this scene (SSR, AVIF); the canvas fades in over it */}
            {!collection && (
                <picture
                    className={cn(
                        'pointer-events-none inset-0',
                        // under a live canvas it is the LCP behind the fade; without one it is
                        // the hero's picture and scrolls away with it
                        live ? 'fixed' : 'absolute h-svh',
                    )}
                >
                    <source
                        media="(max-width: 767px)"
                        srcSet={`/images/amoris/night/poster-${locale === 'ar' ? 'ar' : 'en'}-phone.avif`}
                    />
                    <img
                        src={`/images/amoris/night/poster-${locale === 'ar' ? 'ar' : 'en'}-desktop.avif`}
                        alt=""
                        fetchPriority="high"
                        decoding="async"
                        className="size-full object-cover"
                    />
                </picture>
            )}
            {live && (
                <div
                    // lvh, not inset-0: the address bar moving must never resize the canvas
                    // (every composer buffer would be reallocated mid-scroll)
                    className="pointer-events-none fixed inset-x-0 top-0 h-lvh"
                    data-night-canvas=""
                >
                    <Suspense fallback={null}>
                        <NightScene store={store} tier={tier} />
                    </Suspense>
                </div>
            )}
            {/* round 4: the store header is usable from the first frame, above the S0 cover */}
            <div className="fixed inset-x-0 top-0 z-50 bg-navy-950 pt-[env(safe-area-inset-top)]">
                <NightHeader />
            </div>
            <Cover canvas={canvas} onSkip={() => skipPreload.current()} />
            <main
                ref={main}
                inert={arriving || departing}
                className={cn(
                    'relative',
                    departing && 'invisible',
                    // hide at once under the pour; only the reveal animates. The page RISES
                    // with the pour's clear end (bottom → top), 150 ms behind it
                    !arriving &&
                        'transition-[clip-path] duration-700 ease-(--ease-out)',
                )}
                style={{
                    clipPath: arriving
                        ? 'inset(100% 0 0 0)'
                        : 'inset(0 0 -100vh 0)',
                }}
            >
                {collection ? (
                    <Collection gender={collection} go={go} live={live} />
                ) : (
                    <section
                        ref={hero}
                        aria-label="AMORIS"
                        onPointerMove={onPointerMove}
                        onPointerLeave={() => {
                            store.pointer = null;
                            store.wake();
                        }}
                        // round 4: a finger swipes between the worlds. Horizontal drags reach us
                        // (pan-y keeps vertical scrolling native); on release the seam stays
                        // open toward the world the finger chose
                        onPointerUp={(e) => {
                            if (e.pointerType === 'touch') {
                                store.focus = storyGender;
                                store.pointer = null;
                                store.wake();
                            }
                        }}
                        onPointerCancel={() => {
                            store.pointer = null;
                            store.wake();
                        }}
                        // the hero's words leave as the story bottle takes the centre (first 10 %)
                        style={{
                            opacity:
                                'clamp(0, calc(1 - var(--night-story, 0) * 10 - var(--night-hero, 0) * 3), 1)',
                        }}
                        className="relative grid h-svh touch-pan-y grid-cols-2"
                    >
                        <World gender="men" store={store} go={go} />
                        <World gender="women" store={store} go={go} />
                        <p
                            data-night-cue=""
                            lang="en"
                            dir="ltr"
                            className="pointer-events-none absolute inset-x-0 bottom-10 text-center font-label text-[0.6875rem] tracking-[0.24em] text-ivory-50/80 uppercase lg:bottom-16 max-lg:[@media(min-height:31rem)]:top-20 max-lg:[@media(min-height:31rem)]:bottom-auto" // design-ok: latin-only label
                        >
                            {t('lab.night.label')}
                        </p>
                    </section>
                )}
                {!collection && <Rail />}
                {!collection && (
                    <Story
                        store={store}
                        live={live}
                        storyGender={storyGender}
                        storyRef={storyRef}
                        collectionRef={collectionRef}
                    />
                )}
            </main>
            {!collection && <ThumbBar show={heroGone} go={go} />}
            <DevPanel onReplayIntro={() => undefined} />
            {isClient && perfConfig().debug && (
                <Suspense fallback={null}>
                    <PerfHud />
                </Suspense>
            )}
        </div>
    );
}

function NightHeader() {
    const { count } = useCart();

    return <SiteHeader cartCount={count} />;
}

export default function NightLab() {
    const t = useT();

    return (
        <ExperienceProvider>
            <Head title={t('lab.night.title')} />
            <CartProvider initial={0}>
                <Night />
            </CartProvider>
        </ExperienceProvider>
    );
}
