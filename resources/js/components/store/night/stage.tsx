// AMORIS Night — the persistent stage (P01d round 4, promoted in P04). Inertia remounts the
// PAGE on back / forward; the store, the tier, the SSR poster and the canvas live in this
// layout instead, so a history visit never rebuilds the 3D scene. The canvas is a fixed
// layer behind the DOM, loaded after first paint, only on HIGH/MID and without reduced
// motion or the owner's 3D switch off (DOMAIN §9 experience.*).
import { usePage } from '@inertiajs/react';
import {
    createContext,
    lazy,
    Suspense,
    useContext,
    useEffect,
    useMemo,
    useState,
} from 'react';
import type { ComponentType, ReactNode } from 'react';
import { createNightStore } from '@/components/night/store';
import type { NightStore, NightTier } from '@/components/night/store';
import { detectNightTier } from '@/components/night/tier';
import type { BottleGender } from '@/components/signature/three/materials';
import { useIsClient, whenIdle } from '@/lib/client-only';
import { useMotionSafe } from '@/lib/motion/experience';
import { cn } from '@/lib/utils';
import type { HomeSection } from '@/types/store';

type SceneProps = { store: NightStore; tier: Exclude<NightTier, 'low'> };

export const SEEN_KEY = 'amoris.night.seen';
/** a repeat visit joins the film at the hinge (STORYBOARD S0) */
export const REPEAT_START = 1.2;

/** what the night canvas shows on this page: the two worlds, a collection, or nothing */
export type NightView = BottleGender | 'night';

const Nothing: ComponentType<SceneProps> = () => null;
let scenePromise: Promise<{ default: ComponentType<SceneProps> }> | null = null;
/** one import of the 3D chunk, shared by React.lazy and the S0 progress */
export function loadScene() {
    if (import.meta.env.SSR) {
        return Promise.resolve({ default: Nothing });
    }
    scenePromise ??= import('@/components/night/three/night-scene');

    return scenePromise;
}
const NightScene = lazy(loadScene);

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

function useTier(forced: string | null, enabled: boolean): NightTier | null {
    const [tier, setTier] = useState<NightTier | null>(null);

    useEffect(() => {
        if (!enabled) {
            return;
        }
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
    }, [forced, enabled]);

    return tier;
}

type Stage = {
    store: NightStore;
    tier: NightTier | null;
    live: boolean;
    /** the view the page showed last (a history remount compares against it) */
    lastView: { current: NightView | null };
    /** lab: the film is frozen at this time (frame strips) */
    freezeAt: number | null;
};

const StageContext = createContext<Stage | null>(null);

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
    /** lab only: ?tier= */
    forcedTier?: string | null;
    /** lab only: ?t= */
    freezeAt?: number | null;
}) {
    const { locale } = usePage().props;
    const storeView = useNightView();
    const view = forcedView === undefined ? storeView : forcedView;
    const isClient = useIsClient();
    const { allow3d } = useMotionSafe();
    const tier = useTier(forcedTier, view !== null);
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
    const sceneTier = tier === 'high' || tier === 'mid' ? tier : null;
    const live = isClient && allow3d && view !== null && sceneTier !== null;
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
    const [lastView] = useState<Stage['lastView']>(() => ({ current: null }));
    const value = useMemo(
        () => ({ store, tier, live, lastView, freezeAt }),
        [store, tier, live, lastView, freezeAt],
    );
    const lang = locale === 'ar' ? 'ar' : 'en';

    return (
        <StageContext.Provider value={value}>
            {/* LCP: the S2 rest frame rendered from this scene (SSR, AVIF); the canvas fades in over it */}
            {view === 'night' && (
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
            {live && sceneTier && (
                <div
                    // lvh, not inset-0: the address bar moving must never resize the canvas
                    // (every composer buffer would be reallocated mid-scroll)
                    className="pointer-events-none fixed inset-x-0 top-0 h-lvh"
                    data-night-canvas=""
                >
                    <Suspense fallback={null}>
                        <NightScene store={store} tier={sceneTier} />
                    </Suspense>
                </div>
            )}
            {children}
        </StageContext.Provider>
    );
}
