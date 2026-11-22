// Experience settings (DOMAIN §9 `experience.*`) and the one motion gate every
// animation reads: useMotionSafe(). The storefront feeds the owner's settings (shared
// `shell.experience`, StoreLayout); the design lab's dev panel persists per browser.
import { MotionConfig } from 'motion/react';
import type { ReactNode } from 'react';
import {
    createContext,
    startTransition,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
    useSyncExternalStore,
} from 'react';

export type MotionLevel = 'full' | 'reduced';

export type ExperienceSettings = {
    enable3dHero: boolean;
    enableIntroAnimation: boolean;
    motionLevel: MotionLevel;
    /** Lab only: behave as if the OS asked for reduced motion. */
    forceReducedMotion: boolean;
};

export const defaultExperience: ExperienceSettings = {
    enable3dHero: true,
    enableIntroAnimation: true,
    motionLevel: 'full',
    forceReducedMotion: false,
};

/** Where a provider keeps the lab's toggles (the design lab only; the store passes none). */
export type ExperienceStorage = {
    read: () => Partial<ExperienceSettings>;
    write: (settings: ExperienceSettings) => void;
};

type ExperienceContextValue = {
    settings: ExperienceSettings;
    update: (patch: Partial<ExperienceSettings>) => void;
};

const ExperienceContext = createContext<ExperienceContextValue>({
    settings: defaultExperience,
    update: () => undefined,
});
/** Settings were read from storage (client) — before this, SSR defaults apply. Its own
 *  context: flipping it re-renders only the few components that wait for it, not every card. */
const HydratedContext = createContext(false);

const reducedQuery = '(prefers-reduced-motion: reduce)';

function subscribeReduced(onChange: () => void): () => void {
    const query = window.matchMedia(reducedQuery);
    query.addEventListener('change', onChange);

    return () => query.removeEventListener('change', onChange);
}

/** The OS setting, live. Server snapshot: no preference (the page renders its final state anyway). */
export function usePrefersReducedMotion(): boolean {
    return useSyncExternalStore(
        subscribeReduced,
        () => window.matchMedia(reducedQuery).matches,
        () => false,
    );
}

export function ExperienceProvider({
    children,
    initial = defaultExperience,
    storage = null,
}: {
    children: ReactNode;
    initial?: ExperienceSettings;
    /** design lab: persist the dev panel's toggles (lib/motion/lab-storage) */
    storage?: ExperienceStorage | null;
}) {
    const persist = storage !== null;
    const [settings, setSettings] = useState(initial);
    const [hydrated, setHydrated] = useState(false);

    // the owner's settings changed (a new shell after a visit): follow them unless the lab
    // panel keeps its own values
    useEffect(() => {
        if (!persist) {
            setSettings(initial);
        }
    }, [initial, persist]);

    useEffect(() => {
        const stored = storage?.read() ?? {};
        // only touch the settings when something was stored: a no-op update would still
        // re-render every consumer right after hydration (a long task on mobile). P08: as a
        // transition — an urgent update while the page still hydrates in slices makes React
        // hydrate the rest of it synchronously
        startTransition(() => {
            if (Object.keys(stored).length > 0) {
                setSettings((current) => ({ ...current, ...stored }));
            }
            setHydrated(true);
        });
    }, [storage]);

    const update = useCallback(
        (patch: Partial<ExperienceSettings>) => {
            setSettings((current) => {
                const next = { ...current, ...patch };
                storage?.write(next);

                return next;
            });
        },
        [storage],
    );

    const value = useMemo(() => ({ settings, update }), [settings, update]);
    const { reduced } = deriveMotion(settings, usePrefersReducedMotion());

    useEffect(() => {
        document.documentElement.dataset.motion = reduced ? 'reduced' : 'full';
    }, [reduced]);

    return (
        <ExperienceContext.Provider value={value}>
            <HydratedContext.Provider value={hydrated}>
                {/* our own gate decides; Motion must not apply a second, OS-only rule */}
                <MotionConfig reducedMotion={reduced ? 'always' : 'never'}>
                    {children}
                </MotionConfig>
            </HydratedContext.Provider>
        </ExperienceContext.Provider>
    );
}

function deriveMotion(settings: ExperienceSettings, osReduced: boolean) {
    const reduced =
        osReduced ||
        settings.forceReducedMotion ||
        settings.motionLevel === 'reduced';

    return {
        reduced,
        allowIntro: !reduced && settings.enableIntroAnimation,
        allow3d: !reduced && settings.enable3dHero,
    };
}

export type MotionSafe = ReturnType<typeof deriveMotion> & {
    settings: ExperienceSettings;
    update: ExperienceContextValue['update'];
};

/** The single gate for every animation: OS reduced motion + motion_level + the enable_* settings. */
export function useMotionSafe(): MotionSafe {
    const { settings, update } = useContext(ExperienceContext);
    const osReduced = usePrefersReducedMotion();

    return { ...deriveMotion(settings, osReduced), settings, update };
}

/** true once the lab settings have been read on the client (intro, scroll story wait for it). */
export function useExperienceHydrated(): boolean {
    return useContext(HydratedContext);
}
