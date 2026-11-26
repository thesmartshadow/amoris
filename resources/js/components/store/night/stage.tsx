// AMORIS Night — the persistent stage (P01d round 4, promoted in P04). Inertia remounts the
// PAGE on back / forward; the store, the quality, the SSR poster and the canvas live in this
// layout instead, so a history visit never rebuilds the 3D scene. The canvas is a fixed
// layer behind the DOM, loaded after first paint. Owner decision (2026-11-16): "3D first,
// measure live" — everyone who can run the scene gets it; the canvas steps down its quality
// ladder from real frame times and only the ladder's floor still failing (or a lost context)
// ends in the stills. Reduced motion and the owner's 3D switch (DOMAIN §9) skip the canvas.
import { usePage } from '@inertiajs/react';
import {
    createContext,
    startTransition,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from 'react';
import type { ComponentType, ReactNode } from 'react';
import { createNightStore } from '@/components/night/store';
import type { NightStore, NightTier } from '@/components/night/store';
import { nightConfig } from '@/components/night/config';
import { LADDER, nextRung } from '@/components/night/quality';
import type { QualityStep } from '@/components/night/quality';
import { edgeCode } from '@/components/night/edge';
import { detectNightStart } from '@/components/night/tier';
import type { BottleGender } from '@/components/signature/three/materials';
import { useIsClient, whenIdle } from '@/lib/client-only';
import { useMotionSafe } from '@/lib/motion/experience';
import { cn } from '@/lib/utils';
import { nextTask } from '@/lib/yield';
import type { HomeSection } from '@/types/store';
import { useHeaderEdge } from './header-edge';

type SceneProps = {
    store: NightStore;
    level: number;
    pinned: boolean;
    onSlow: (ratio: number, rungs: number) => void;
    onContextLost: () => void;
};

export const SEEN_KEY = 'amoris.night.seen';
/** a repeat visit joins the film at the hinge (STORYBOARD S0) */
export const REPEAT_START = 1.2;

/** what the night canvas shows on this page: the two worlds, a collection, or nothing */
export type NightView = BottleGender | 'night';

const Nothing: ComponentType<SceneProps> = () => null;
type SceneModule = { default: ComponentType<SceneProps> };
let scenePromise: Promise<SceneModule> | null = null;
let sceneModule: SceneModule | null = null;
/** one import of the 3D chunk, shared by the stage and the S0 progress */
export function loadScene(): Promise<SceneModule> {
    if (import.meta.env.SSR) {
        return Promise.resolve({ default: Nothing });
    }
    scenePromise ??= import('@/components/night/three/night-scene').then(
        (m) => (sceneModule = m),
    );

    return scenePromise;
}

/**
 * The 3D scene component once its chunk is loaded (null before). P08: not React.lazy — a lazy
 * component suspends on its first render even when its chunk is already here, and React then
 * holds the reveal for up to 300 ms (its Suspense throttle: a 255 ms timer before the canvas
 * mounted in the host trace).
 */
function useNightScene(enabled: boolean): ComponentType<SceneProps> | null {
    const [, loaded] = useState(0);
    useEffect(() => {
        if (enabled && !sceneModule) {
            let alive = true;
            // a transition: an urgent update here, while the page still hydrates in slices,
            // made React hydrate the rest of the page synchronously (a 90 ms task, P08 trace)
            void loadScene().then(
                () => alive && startTransition(() => loaded((n) => n + 1)),
            );

            return () => {
                alive = false;
            };
        }
    }, [enabled]);

    return enabled ? (sceneModule?.default ?? null) : null;
}

/** the home's first section is the night hero (it owns the poster, the film and S2) */
export function heroIsNight(sections: HomeSection[] | undefined): boolean {
    const first = sections?.[0];

    return first?.type === 'hero' && first.variant === 'night';
}

/** The night view of the current page (null = the page has no night scene). */
export function useNightView(): NightView | null {
    const { component, props } = usePage<{
        gender?: string;
        sections?: HomeSection[];
    }>();
    if (component === 'store/collection') {
        return props.gender === 'men' || props.gender === 'women'
            ? props.gender
            : null;
    }
    if (component === 'store/home') {
        return heroIsNight(props.sections) ? 'night' : null;
    }

    return null;
}

/** the live quality: the ladder rung, or LOW; null until decided */
type QualityState = {
    level: number | 'low';
    pinned: boolean;
    reason: string;
    steps: QualityStep[];
};

const DEV_TIER_KEY = 'amoris.night.tier';

/** local env only (the server shares `nightDev` there): ?tier=high|mid|low|auto, kept for the
 *  session so the pour's visits keep it */
function useDevTier(): string | null {
    const { nightDev } = usePage<{ nightDev?: { tier: string | null } }>()
        .props;
    if (!nightDev || typeof window === 'undefined') {
        return null;
    }
    try {
        if (nightDev.tier === 'auto') {
            sessionStorage.removeItem(DEV_TIER_KEY);

            return null;
        }
        if (nightDev.tier) {
            sessionStorage.setItem(DEV_TIER_KEY, nightDev.tier);
        }

        return nightDev.tier ?? sessionStorage.getItem(DEV_TIER_KEY);
    } catch {
        return nightDev.tier;
    }
}

function useNightQuality(forced: string | null, enabled: boolean) {
    const [state, setState] = useState<QualityState | null>(null);

    useEffect(() => {
        if (!enabled) {
            return;
        }
        let alive = true;
        const detect = () => {
            void detectNightStart(forced).then((start) => {
                if (!alive) {
                    return;
                }
                const next: QualityState =
                    start.kind === 'low'
                        ? {
                              level: 'low',
                              pinned: true,
                              reason: start.reason,
                              steps: [],
                          }
                        : {
                              level: start.level,
                              pinned: start.pinned,
                              reason: start.reason,
                              steps: [],
                          };
                nightConfig().lab?.onQuality?.({ ...next, start: true });
                // P04 (phone telemetry): going live re-renders the page's scenes; as a
                // transition React renders it in time slices instead of one long task
                startTransition(() => setState(next));
            });
        };
        // the tier in a task of its own (P08: the WebGL probe ran inside the hydration task),
        // right away: "3D first" — a repeat visit no longer waits for an idle period either
        void nextTask().then(() => alive && detect());

        return () => {
            alive = false;
        };
    }, [forced, enabled]);

    /** one rung down (cheapest change first); below the floor: the stills */
    const stepDown = useCallback(
        (ratio: number, rungs = 1, reason: QualityStep['reason'] = 'slow') => {
            setState((current) => {
                if (!current || current.level === 'low') {
                    return current;
                }
                if (current.pinned && reason !== 'context-lost') {
                    return current;
                }
                const from = current.level;
                let to = from;
                if (reason !== 'context-lost') {
                    for (let i = 0; i < rungs; i += 1) {
                        to = nextRung(to, window.devicePixelRatio);
                    }
                }
                to = reason === 'context-lost' ? -1 : to;
                const toLow = to === -1 || to === from;
                const step: QualityStep = {
                    at: Math.round(performance.now()),
                    from,
                    to: toLow ? -1 : to,
                    reason: toLow && reason === 'slow' ? 'floor' : reason,
                    ratio,
                };
                const next: QualityState = {
                    ...current,
                    level: toLow ? 'low' : to,
                    steps: [...current.steps, step].slice(-12),
                };
                nightConfig().lab?.onQuality?.({ ...next, start: false });

                return next;
            });
        },
        [],
    );

    return { state, stepDown };
}

type Stage = {
    store: NightStore;
    tier: NightTier | null;
    /** the canvas runs */
    live: boolean;
    /** the page lays out for the live scene: from the server on, until the visit turns out
     *  LOW / reduced / 3D off (P04 "3D first": going live no longer re-lays-out the page) */
    layoutLive: boolean;
    /** the view the page showed last (a history remount compares against it) */
    lastView: { current: NightView | null };
    /** lab: the film is frozen at this time (frame strips) */
    freezeAt: number | null;
};

const StageContext = createContext<Stage | null>(null);
/** the scene store alone: it never changes for the life of the stage, so the sections that
 *  only talk to the canvas never re-render when the stage's quality or tier changes (P04) */
const StoreContext = createContext<NightStore | null>(null);

/** the store when this page has a night stage (unisex collections do not) */
export function useOptionalNightStore(): NightStore | null {
    return useContext(StoreContext);
}

export function useNightStore(): NightStore {
    const store = useContext(StoreContext);
    if (!store) {
        throw new Error('NightStage missing');
    }

    return store;
}

export function useStage(): Stage {
    const stage = useContext(StageContext);
    if (!stage) {
        throw new Error('NightStage missing');
    }

    return stage;
}

/** the pour driver, loaded ahead so a history arrival starts on its first frame */
export let pourDriver: typeof import('@/components/night/pour-driver') | null =
    null;

export function NightStage({
    children,
    forcedTier = null,
    freezeAt = null,
    view: forcedView,
}: {
    children: ReactNode;
    /** lab only: the view of its own pages */
    view?: NightView | null;
    /** lab only: ?tier= (the store reads its local-env ?tier= itself) */
    forcedTier?: string | null;
    /** lab only: ?t= */
    freezeAt?: number | null;
}) {
    const { locale } = usePage().props;
    const storeView = useNightView();
    const view = forcedView === undefined ? storeView : forcedView;
    const isClient = useIsClient();
    const { allow3d } = useMotionSafe();
    const devTier = useDevTier();
    const { state: quality, stepDown } = useNightQuality(
        forcedTier ?? devTier,
        view !== null,
    );
    const level = quality?.level ?? null;
    const tier: NightTier | null =
        level === null ? null : level === 'low' ? 'low' : LADDER[level].tier;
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
    const live =
        isClient && allow3d && view !== null && typeof level === 'number';
    // P08: the 3D chunk downloads and compiles while the tier is detected, not after it
    const wants3d = isClient && allow3d && view !== null;
    const NightScene = useNightScene(wants3d);
    const layoutLive = allow3d && view !== null && level !== 'low';
    // P04 (phone telemetry): Android drops the GL context of a page in the background (screen
    // locked). That loss is not the device failing the scene: build a fresh canvas when the
    // page is visible again. A loss while visible ends in the stills.
    const [canvasKey, setCanvasKey] = useState(0);
    const onContextLost = useCallback(() => {
        if (document.visibilityState === 'visible') {
            stepDown(0, 1, 'context-lost');

            return;
        }
        const back = () => {
            if (document.visibilityState === 'visible') {
                document.removeEventListener('visibilitychange', back);
                setCanvasKey((k) => k + 1);
            }
        };
        document.addEventListener('visibilitychange', back);
    }, [stepDown]);
    useEffect(() => {
        if (import.meta.env.SSR || !live) {
            return;
        }

        return whenIdle(() => {
            void import('@/components/night/pour-driver').then((m) => {
                pourDriver = m;
            });
        }, 3000);
    }, [live]);
    // P10a-fixes: the canvas draws the same header edge as the DOM (header-edge.tsx)
    const edge = useHeaderEdge();
    useEffect(() => {
        store.edge = edgeCode(edge);
        store.wake();
    }, [store, edge]);
    const [lastView] = useState<Stage['lastView']>(() => ({ current: null }));
    const value = useMemo(
        () => ({ store, tier, live, layoutLive, lastView, freezeAt }),
        [store, tier, live, layoutLive, lastView, freezeAt],
    );
    const lang = locale === 'ar' ? 'ar' : 'en';

    return (
        <StoreContext.Provider value={store}>
            <StageContext.Provider value={value}>
                {/* LCP: the S2 rest frame rendered from this scene (SSR, AVIF); the canvas fades in over it */}
                {view === 'night' && (
                    <picture
                        className={cn(
                            'pointer-events-none inset-0',
                            // under a live canvas it is the LCP behind the fade; without one it is
                            // the hero's picture and scrolls away with it
                            layoutLive ? 'fixed' : 'absolute h-svh',
                        )}
                    >
                        <source
                            media="(max-width: 767px)"
                            srcSet={`/images/amoris/night/poster-${lang}-phone.avif`}
                        />
                        <img
                            src={`/images/amoris/night/poster-${lang}-desktop.avif`}
                            alt=""
                            fetchPriority="high"
                            decoding="async"
                            className="size-full object-cover"
                        />
                    </picture>
                )}
                {live && typeof level === 'number' && (
                    <div
                        // lvh, not inset-0: the address bar moving must never resize the canvas
                        // (every composer buffer would be reallocated mid-scroll)
                        className="pointer-events-none fixed inset-x-0 top-0 h-lvh"
                        data-night-canvas=""
                    >
                        {NightScene && (
                            <NightScene
                                key={canvasKey}
                                store={store}
                                level={level}
                                pinned={quality?.pinned ?? false}
                                onSlow={stepDown}
                                onContextLost={onContextLost}
                            />
                        )}
                    </div>
                )}
                {children}
            </StageContext.Provider>
        </StoreContext.Provider>
    );
}
