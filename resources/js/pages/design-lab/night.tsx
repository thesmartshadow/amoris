// P01d design lab: "AMORIS Night", the cinematic home experience
// (docs/design/STORYBOARD.md). The DOM is the content; the canvas is a fixed layer
// behind it, loaded after first paint, only on HIGH/MID tiers and without reduced motion.
// Lab switches: ?tier=high|mid|low · ?film=1 (replay S0 + S1) · ?film=0 · ?t=<s> (freeze
// the film at that time, for frame strips).
import { Head, usePage } from '@inertiajs/react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { ComponentType, PointerEvent } from 'react';
import '../../../css/night.css';
import type { BottleGender } from '@/components/signature/three/materials';
import { DevPanel } from '@/components/signature/dev-panel';
import { createNightStore } from '@/components/night/store';
import type { NightStore, NightTier } from '@/components/night/store';
import { detectNightTier } from '@/components/night/tier';
import { useIsClient, whenIdle } from '@/lib/client-only';
import { useT } from '@/lib/i18n';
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
const NightScene = lazy(() =>
    import.meta.env.SSR
        ? Promise.resolve({ default: Nothing })
        : import('@/components/night/three/night-scene'),
);

function useQuery(): URLSearchParams {
    const { url } = usePage();

    return new URLSearchParams(url.split('?')[1] ?? '');
}

function useTier(forced: string | null): NightTier | null {
    const [tier, setTier] = useState<NightTier | null>(null);

    useEffect(() => {
        let alive = true;
        const cancel = whenIdle(() => {
            void detectNightTier(forced).then((t) => alive && setTier(t));
        });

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

function World({ gender, store }: { gender: BottleGender; store: NightStore }) {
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
            <h2 className="w-max max-w-[min(16rem,30vw)] text-start font-display text-[clamp(1.25rem,2.8vw,2.5rem)] leading-[1.3] font-medium text-ivory-50 max-lg:max-w-[40vw]">
                <Words text={t(`lab.night.${gender}.title`)} />
            </h2>
            <a
                data-night-cue=""
                href={`/${locale}/design-lab/night/collection/${gender}`}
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

function Night() {
    const { locale } = usePage().props;
    const query = useQuery();
    const isClient = useIsClient();
    const { allow3d } = useMotionSafe();
    const tier = useTier(query.get('tier'));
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
    // lab capture hook: frame strips set the film time directly (?t=)
    useEffect(() => {
        if (freezeAt !== null) {
            window.__nightStore = store;
        }
    }, [freezeAt, store]);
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
                void import('@/components/night/film-driver').then(({ playFilm }) => {
                    if (alive) {
                        window.__nightFilm = playFilm(el, store, { paused: true });
                        window.__nightFilm.seek(freezeAt);
                    }
                });
            };

            return () => {
                alive = false;
                window.__nightFilm?.kill();
            };
        }
        const state = root.dataset.night;
        if (!live || (state !== 'preload' && state !== 'film')) {
            delete root.dataset.night;
            store.phase = 'worlds';
            store.wake();

            return;
        }
        let film: { kill: () => void } | null = null;
        let alive = true;
        store.onReady = () => {
            if (!alive || !hero.current) {
                return;
            }
            const el = hero.current;
            void import('@/components/night/film-driver').then(
                ({ playFilm }) => {
                    if (!alive) {
                        return;
                    }
                    film = playFilm(el, store, {
                        startAt: state === 'film' ? REPEAT_START : 0,
                        onDone: () => {
                            try {
                                sessionStorage.setItem(SEEN_KEY, '1');
                            } catch {
                                // storage blocked: the film plays again next time
                            }
                        },
                    });
                },
            );
        };

        return () => {
            alive = false;
            store.onReady = () => {};
            film?.kill();
        };
    }, [tier, live, freezeAt, store]);

    const onPointerMove = (e: PointerEvent<HTMLElement>) => {
        const x = e.clientX / window.innerWidth;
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
            {live && (
                <div
                    className="pointer-events-none fixed inset-0"
                    data-night-canvas=""
                >
                    <Suspense fallback={null}>
                        <NightScene store={store} tier={tier} />
                    </Suspense>
                </div>
            )}
            <main className="relative">
                <section
                    ref={hero}
                    aria-label="AMORIS"
                    onPointerMove={onPointerMove}
                    onPointerLeave={() => {
                        store.pointer = null;
                        store.wake();
                    }}
                    className="grid h-svh grid-cols-2"
                >
                    <World gender="men" store={store} />
                    <World gender="women" store={store} />
                </section>
            </main>
            <DevPanel onReplayIntro={() => undefined} />
        </div>
    );
}

export default function NightLab() {
    const t = useT();

    return (
        <ExperienceProvider>
            <Head title={t('lab.night.title')} />
            <Night />
        </ExperienceProvider>
    );
}
