// AMORIS Night — the page half (P01d, promoted in P04): the S0 cover and film, the pour
// between the night and a collection (S2.P, and its DOM version on LOW / reduced), the
// history arrival, the S3/S4 scroll driver and the phone thumb bar. Pages compose their own
// sections inside it (render prop), in the owner's order.
import { router } from '@inertiajs/react';
import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { flushSync } from 'react-dom';
import type { MouseEvent, ReactNode, Ref, RefObject } from 'react';
import { monogram } from '@/components/brand/logo-paths';
import { nightConfig } from '@/components/night/config';
import { whenIdle } from '@/lib/client-only';
import { useT } from '@/lib/i18n';
import { useMotionSafe } from '@/lib/motion/experience';
import { SAFE_SIDES } from '@/components/store/chrome';
import { cn } from '@/lib/utils';
import {
    loadScene,
    pourDriver,
    REPEAT_START,
    SEEN_KEY,
    useStage,
} from './stage';
import { curtainBackground, useHeaderEdge } from './header-edge';
import type { NightView } from './stage';
import type { BottleGender } from '@/components/signature/three/materials';

export type Go = (e: MouseEvent<HTMLAnchorElement>, to: NightView) => void;

/** where each night view lives (store routes, or the lab's) */
export type NightHrefs = Record<NightView, string>;

export type NightPageContext = {
    go: Go;
    hrefs: NightHrefs;
    /** the page lays out for the live scene (the canvas may still be starting) */
    live: boolean;
    /** S3/S4 lay out for the canvas (scroll-driven once it runs) */
    liveStory: boolean;
    heroRef: RefObject<HTMLElement | null>;
    storyRef: RefObject<HTMLElement | null>;
    collectionRef: RefObject<HTMLElement | null>;
    /** the world last pointed at carries the reader through the story (notes follow it) */
    storyGender: BottleGender;
    setStoryGender: (gender: BottleGender) => void;
};

/** ms after the page clip starts rising until it has passed the title (≈ 45 % height) */
const TITLE_AFTER_CLIP = 260;

/** Round 4 (director r4): the collection <h1> rises word by word at rise + 150 ms
 *  (700 ms --ease-out, 110 ms stagger) instead of popping in with the page clip. */
function revealTitle(after = 0): void {
    document
        .querySelectorAll<HTMLElement>('[data-night-title] [data-title-word]')
        .forEach((w, i) =>
            w.animate(
                [
                    { transform: 'translateY(0.6em)', opacity: 0 },
                    { transform: 'none', opacity: 1 },
                ],
                {
                    duration: 700,
                    // round 4b (director): the words start only once the rising page clip
                    // is past the title, so no frame shaves an ascender
                    delay: after + TITLE_AFTER_CLIP + i * 110,
                    // --ease-out (tokens.css)
                    easing: 'cubic-bezier(0.2, 0.7, 0.1, 1)',
                    fill: 'backwards',
                },
            ),
        );
}

/** after a pour or a history arrival: focus the new page's heading (keyboard and screen
 *  readers continue there, not at the top of the document) */
function focusArrival(to: NightView): void {
    requestAnimationFrame(() =>
        document
            .querySelector<HTMLElement>(
                to === 'night' ? '#night-worlds-title' : '[data-night-title]',
            )
            ?.focus({ preventScroll: true }),
    );
}

/** S0: the navy void with the monogram as a 6 % hairline guide; the filaments draw over it. */
function Cover({
    canvas,
    onSkip,
}: {
    canvas: Ref<HTMLCanvasElement>;
    onSkip: () => void;
}) {
    const t = useT();
    const [, , vbW, vbH] = monogram.viewBox.split(' ').map(Number);

    return (
        <div
            data-night-cover=""
            role="region"
            aria-label={t('store.night.cover')}
            className="fixed inset-0 z-40 bg-navy-950"
        >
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
                data-night-skip
                onClick={onSkip}
                // round 4: always visible (phones never focus it), in the thumb zone, clear of
                // the home indicator
                className="absolute end-4 bottom-[max(1rem,env(safe-area-inset-bottom))] min-h-11 border border-line-on-field px-4 text-sm text-ivory-50 outline-none hover:border-foil-500 focus-visible:outline focus-visible:outline-1 focus-visible:outline-foil-500"
            >
                {t('store.night.skip')}
            </button>
        </div>
    );
}

/** Round 4: phones — once the hero has scrolled away, the two shop entries sit in the thumb
 *  zone (above the home indicator). Never covers the hero's own CTAs. The cart stays in the
 *  fixed header only (one cart icon). */
function ThumbBar({
    show,
    go,
    hrefs,
}: {
    show: boolean;
    go: Go;
    hrefs: NightHrefs;
}) {
    const t = useT();
    const link =
        'inline-flex min-h-11 flex-1 items-center justify-center border border-foil-500 px-3 text-sm text-ivory-50 outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-500';

    return (
        <nav
            aria-label={t('store.night.bar.label')}
            inert={!show}
            style={SAFE_SIDES}
            className={cn(
                'fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-line-on-field bg-navy-950 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] transition-transform duration-300 ease-(--ease-out) [--bar-gutter:1rem] motion-reduce:transition-none lg:hidden',
                show ? 'translate-y-0' : 'translate-y-full',
            )}
        >
            {(['men', 'women'] as const).map((g) => (
                <a
                    key={g}
                    href={hrefs[g]}
                    onClick={(e) => go(e, g)}
                    className={link}
                >
                    {t(`store.night.${g}.cta`)}
                </a>
            ))}
        </nav>
    );
}

export function NightPage({
    view,
    hrefs,
    liveStory: wantsLiveStory = false,
    thumbBar = false,
    children,
}: {
    view: NightView;
    hrefs: NightHrefs;
    /** the page has S3 + S4 in lab order right after each other (scroll-driven on the canvas) */
    liveStory?: boolean;
    thumbBar?: boolean;
    children: (context: NightPageContext) => ReactNode;
}) {
    const collection = view === 'night' ? null : view;
    // the page a pour is bringing in stays under its cover (inert, clipped) until the reveal;
    // the page it is leaving is hidden at once (a fixed copy of it clips its words out)
    const [pourFrom, setPourFrom] = useState<NightView | null>(null);
    const arriving = pourFrom !== null && pourFrom !== view;
    const departing = pourFrom !== null && pourFrom === view;
    const main = useRef<HTMLElement>(null);
    const { reduced } = useMotionSafe();
    const edge = useHeaderEdge();
    const { store, tier, live, layoutLive, lastView, freezeAt } = useStage();
    const liveStory = live && wantsLiveStory;
    const heroRef = useRef<HTMLElement>(null);
    const canvas = useRef<HTMLCanvasElement>(null);
    const storyRef = useRef<HTMLElement>(null);
    const collectionRef = useRef<HTMLElement>(null);
    const skipPreload = useRef<() => void>(() => undefined);
    const [storyGender, setStoryGender] = useState<BottleGender>('men');

    // the film starts on the canvas's first complete frame; without a canvas the masks lift
    useEffect(() => {
        const root = document.documentElement;
        // client-only: the SSR build folds the drivers' imports away
        if (import.meta.env.SSR || tier === null) {
            return;
        }
        if (freezeAt !== null) {
            // lab frame strips: the whole film (canvas + DOM) paused, seekable from the capture script
            let alive = true;
            let frozen: { kill: () => void } | null = null;
            store.onReady = () => {
                const el = heroRef.current;
                if (!alive || !el) {
                    return;
                }
                void import('@/components/night/film-driver').then(
                    ({ playFilm }) => {
                        if (alive) {
                            const film = playFilm(el, store, {
                                paused: true,
                            });
                            film.seek(freezeAt);
                            frozen = film;
                            nightConfig().lab?.onFrozenFilm?.(film);
                        }
                    },
                );
            };

            return () => {
                alive = false;
                frozen?.kill();
            };
        }
        const state = root.dataset.night;
        const cover = document.querySelector<HTMLElement>('[data-night-cover]');
        // while the S0 cover hides the page, Tab must not walk the hidden links under it
        // (the cover's own skip button and the fixed header stay reachable)
        const page = main.current;
        let coverTimer = 0;
        const release = () => {
            window.clearTimeout(coverTimer);
            if (page) {
                page.inert = false;
            }
        };
        if (state === 'preload') {
            // the opening has started: the next visit — even one that left mid-film, or
            // whose cover only the CSS failsafe lifted — gets the short version
            try {
                sessionStorage.setItem(SEEN_KEY, '1');
                localStorage.setItem(SEEN_KEY, '1');
            } catch {
                // storage blocked: the full opening again next time
            }
        }
        if (state === 'preload' && page) {
            page.inert = true;
            // the CSS failsafe hides the cover at 6 s: never leave the page inert past it
            coverTimer = window.setTimeout(release, 6500);
        }
        /** S0 → S1: the 3D canvas already shows the stamp underneath; the cover fades out over it */
        const liftCover = (delay = 0, duration = 450) =>
            cover
                ?.animate([{ opacity: 1 }, { opacity: 0 }], {
                    duration,
                    delay,
                    easing: 'cubic-bezier(.65,0,.35,1)',
                    fill: 'forwards',
                })
                .finished.then(() => cover.style.removeProperty('display'));
        if (!live || (state !== 'preload' && state !== 'film')) {
            // LOW / reduced: no film; a first visit still sees the monogram cover briefly.
            // Round 4b (director): LOW draws the monogram (SVG stroke, 900 ms) and the hero
            // words rise in after the cover lifts — designed, not static
            if (state === 'preload' && cover) {
                cover.style.display = 'block';
                const path = cover.querySelector<SVGPathElement>('svg path');
                if (path && !reduced) {
                    const length = path.getTotalLength();
                    path.style.stroke = 'var(--foil-500)';
                    path.style.strokeDasharray = String(length);
                    path.animate(
                        [{ strokeDashoffset: length }, { strokeDashoffset: 0 }],
                        {
                            duration: 900,
                            // --ease-inout
                            easing: 'cubic-bezier(0.65, 0, 0.35, 1)',
                            fill: 'both',
                        },
                    );
                    heroRef.current
                        ?.querySelectorAll<HTMLElement>('[data-night-word]')
                        .forEach((w, i) =>
                            w.animate(
                                [
                                    {
                                        transform: 'translateY(0.6em)',
                                        opacity: 0,
                                    },
                                    { transform: 'none', opacity: 1 },
                                ],
                                {
                                    duration: 700,
                                    delay: 1150 + i * 110,
                                    easing: 'cubic-bezier(0.2, 0.7, 0.1, 1)',
                                    fill: 'backwards',
                                },
                            ),
                        );
                }
                void liftCover(reduced ? 600 : 1000)?.then(release);
                try {
                    // the next visit gets the short version (the setting's "returning visitors")
                    localStorage.setItem(SEEN_KEY, '1');
                } catch {
                    // storage blocked
                }
            }
            delete root.dataset.night;
            // round 4: this effect re-runs when the tier resolves; on a collection it must
            // not reset the scene to the two worlds (a direct load showed the S2 rest)
            if (!store.pour) {
                store.phase = collection ? 'collection' : 'worlds';
                store.collection = collection;
            }
            store.wake();

            return;
        }
        let film: { kill: () => void } | null = null;
        let preloader: { destroy: () => void; skip: () => void } | null = null;
        let alive = true;
        const play = (startAt: number) => {
            const el = heroRef.current;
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
                            let navy: Animation | undefined;
                            if (cover) {
                                cover.style.display = 'block';
                                // owner, P01d close (no dip at the hand-off): the navy lifts
                                // first, so the 3D stamp lies under the full-bright filaments
                                // before they fade
                                navy = cover.animate(
                                    [
                                        {
                                            backgroundColor:
                                                getComputedStyle(cover)
                                                    .backgroundColor,
                                        },
                                        { backgroundColor: 'transparent' },
                                    ],
                                    {
                                        duration: 150,
                                        easing: 'linear',
                                        fill: 'forwards',
                                    },
                                );
                            }
                            // the 3D stamp holds still (registered under the filaments) until
                            // the navy is gone; the camera then moves while the filaments fade
                            window.setTimeout(() => alive && play(0), 120);
                            void liftCover(100, 300)?.then(() => {
                                // the cover is hidden again: its navy comes back for later use
                                navy?.cancel();
                                pre.destroy();
                                release();
                                // the S0 is over: a later re-run of this effect must not
                                // treat the page as still under its cover
                                delete root.dataset.night;
                            });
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
            release();
            store.onReady = () => {};
            film?.kill();
            preloader?.destroy();
        };
    }, [tier, live, freezeAt, store, collection, reduced]);

    /** LOW / reduced (no canvas): the storyboard's DOM pour — a CSS ombré falls (450 ms
     *  p2.in), the visit, its clear end rises off the new page (250 ms); reduced motion:
     *  a 180 ms cross-fade. */
    const domPour = async (href: string, to: NightView, replace: boolean) => {
        const visit = () =>
            new Promise<void>((resolve) => {
                router.visit(href, { replace, onFinish: () => resolve() });
            });
        if (reduced) {
            await main.current?.animate([{ opacity: 1 }, { opacity: 0 }], {
                duration: 180,
                fill: 'forwards',
            }).finished;
            await visit();
            requestAnimationFrame(() =>
                document
                    .querySelector('main')
                    ?.animate([{ opacity: 0 }, { opacity: 1 }], {
                        duration: 180,
                    }),
            );
            focusArrival(to);

            return;
        }
        const cover = document.createElement('div');
        cover.setAttribute('aria-hidden', 'true');
        cover.style.cssText = `position:fixed;inset:0;z-index:45;pointer-events:none;background:${
            to === 'night'
                ? 'var(--navy-950)'
                : curtainBackground(to, edge, window.innerWidth)
        }`;
        document.body.append(cover);
        await cover.animate(
            [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }],
            // power2.in
            {
                duration: 450,
                easing: 'cubic-bezier(0.55, 0.085, 0.68, 0.53)',
                fill: 'forwards',
            },
        ).finished;
        await visit();
        focusArrival(to);
        await cover.animate(
            [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 100% 0)' }],
            // power2.out
            {
                duration: 250,
                easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
                fill: 'forwards',
            },
        ).finished;
        cover.remove();
    };

    /** S2.P — the pour to a collection or back to the night (links, and back/forward) */
    const pour = (href: string, to: NightView, replace = false) => {
        if (import.meta.env.SSR) {
            return;
        }
        if (!live) {
            void domPour(href, to, replace);

            return;
        }
        let arrived = () => {};
        const visited = new Promise<void>((resolve) => {
            arrived = resolve;
        });
        // the leaving page's words leave on a fixed copy (the real DOM is replaced at once)
        const leaving = main.current?.cloneNode(true) as
            | HTMLElement
            | undefined;
        if (leaving) {
            leaving.setAttribute('aria-hidden', 'true');
            // a picture of the old page: nothing in it can take focus or clash on an id
            leaving.inert = true;
            leaving
                .querySelectorAll('[id]')
                .forEach((el) => el.removeAttribute('id'));
            leaving.removeAttribute('id');
            leaving.removeAttribute('style');
            leaving.style.cssText =
                'position:fixed;inset:0;z-index:20;pointer-events:none;overflow:hidden';
            leaving.style.transform = `translateY(${-window.scrollY}px)`;
            document.body.append(leaving);
            window.setTimeout(() => leaving.remove(), 700);
        }
        // hide the leaving page (its copy lifts its words out) before the next paint
        flushSync(() => setPourFrom(view));
        const visit = () =>
            router.visit(href, {
                replace,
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
                    setPourFrom(null);
                    requestAnimationFrame(() => revealTitle());
                    focusArrival(to);
                },
            }),
        );
    };

    const pourRef = useRef(pour);
    pourRef.current = pour;
    // stable across renders (the latest pour behind a ref), so the memoised sections keep it
    const go = useCallback<Go>((e, to) => {
        // new tab / window: the browser's own behaviour
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) {
            return;
        }
        e.preventDefault();
        pourRef.current(e.currentTarget.href, to);
    }, []);

    // round 4: back / forward. Inertia restores a history page by remounting the page
    // component; the store and the canvas live in the persistent NightStage layout, so they
    // survive, and the arrival plays the pour's second half on the very frame the restored
    // page appears — no hard cut, no rebuilt scene.
    useLayoutEffect(() => {
        const previous = lastView.current;
        lastView.current = view;
        if (previous === null || previous === view || store.pour) {
            return;
        }
        if (!live) {
            // LOW / reduced history arrivals: reduced = a 180 ms fade; LOW = the DOM ombré's
            // clear end rising off the restored page
            if (reduced) {
                main.current?.animate([{ opacity: 0 }, { opacity: 1 }], {
                    duration: 180,
                });
                focusArrival(view);

                return;
            }
            const cover = document.createElement('div');
            cover.setAttribute('aria-hidden', 'true');
            cover.style.cssText = `position:fixed;inset:0;z-index:45;pointer-events:none;background:${
                view === 'night'
                    ? 'var(--navy-950)'
                    : curtainBackground(view, edge, window.innerWidth)
            }`;
            document.body.append(cover);
            void cover
                .animate(
                    [
                        { clipPath: 'inset(0 0 0 0)' },
                        { clipPath: 'inset(0 0 100% 0)' },
                    ],
                    {
                        duration: 450,
                        // power2.out
                        easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
                        fill: 'forwards',
                    },
                )
                .finished.then(() => cover.remove());
            revealTitle(0);
            focusArrival(view);

            return;
        }
        if (!pourDriver) {
            return;
        }
        pourDriver.playArrival(store, view);
        const { front } = pourDriver.ARRIVAL;
        main.current?.animate(
            [
                { clipPath: 'inset(100% 0 0 0)' },
                { clipPath: 'inset(0 0 -100vh 0)' },
            ],
            {
                duration: 700,
                // the page rises with the clear end, 150 ms behind it
                delay: front + 150,
                // --ease-out (tokens.css)
                easing: 'cubic-bezier(0.2, 0.7, 0.1, 1)',
                fill: 'backwards',
            },
        );
        revealTitle(front + 150);
    }, [view, live, store, lastView, reduced, edge]);

    // round 4: the phone thumb bar appears once the hero (and its own CTAs) has scrolled away
    const [heroGone, setHeroGone] = useState(false);
    useEffect(() => {
        const el = heroRef.current;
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

    // round 4: prefetch the pour targets once the page has settled (touch never hovers, so a
    // hover-only prefetch left every phone pour waiting on the network)
    useEffect(() => {
        if (!live) {
            return;
        }
        const targets = collection ? [hrefs.night] : [hrefs.men, hrefs.women];

        return whenIdle(() => {
            for (const url of targets) {
                router.prefetch(url, {}, { cacheFor: '5m' });
            }
        }, 4000);
    }, [live, collection, hrefs.night, hrefs.men, hrefs.women]);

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
            import.meta.env.SSR ||
            !liveStory ||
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
                    stop = startScroll(store, story, coll, heroRef.current);
                }
            },
        );

        return () => {
            alive = false;
            stop?.();
            store.story = 0;
            store.s4 = 0;
        };
    }, [liveStory, collection, store]);

    // P04 (phone telemetry): the section tree is memoised on what lays it out — the stage
    // going live, a pour's state or the thumb bar no longer re-render every rail and card
    const { night: hrefNight, men: hrefMen, women: hrefWomen } = hrefs;
    const sections = useMemo(
        () =>
            children({
                go,
                hrefs: { night: hrefNight, men: hrefMen, women: hrefWomen },
                // the sections lay out for the live scene from the first paint (the canvas
                // joins when it is ready)
                live: layoutLive,
                liveStory: layoutLive && wantsLiveStory,
                heroRef,
                storyRef,
                collectionRef,
                storyGender,
                setStoryGender,
            }),
        [
            children,
            go,
            hrefNight,
            hrefMen,
            hrefWomen,
            layoutLive,
            wantsLiveStory,
            storyGender,
        ],
    );

    return (
        <>
            {view === 'night' && (
                <Cover canvas={canvas} onSkip={() => skipPreload.current()} />
            )}
            <main
                ref={main}
                id="main"
                inert={arriving || departing}
                className={cn(
                    'relative',
                    departing && 'invisible',
                    // hide at once under the pour; only the reveal animates. The page RISES
                    // with the pour's clear end (bottom → top), 150 ms behind it
                    !arriving &&
                        'transition-[clip-path] duration-700 ease-(--ease-out) motion-reduce:transition-none',
                )}
                style={{
                    clipPath: arriving
                        ? 'inset(100% 0 0 0)'
                        : 'inset(0 0 -100vh 0)',
                }}
            >
                {sections}
            </main>
            {thumbBar && view === 'night' && (
                <ThumbBar show={heroGone} go={go} hrefs={hrefs} />
            )}
        </>
    );
}
