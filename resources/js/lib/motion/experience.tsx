// Experience settings (DOMAIN §9 `experience.*`) and the one motion gate every
// animation reads: useMotionSafe(). In the P01c lab the values come from the dev
// panel (persisted per browser); P08 wires them to the owner's settings.
import { MotionConfig } from 'motion/react';
import type { ReactNode } from 'react';
import {
    createContext,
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

const STORAGE_KEY = 'amoris.lab.experience';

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

function readStored(): Partial<ExperienceSettings> {
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);

        return raw ? (JSON.parse(raw) as Partial<ExperienceSettings>) : {};
    } catch {
        return {};
    }
}

export function ExperienceProvider({
    children,
    initial = defaultExperience,
    persist = true,
}: {
    children: ReactNode;
    initial?: ExperienceSettings;
    persist?: boolean;
}) {
    const [settings, setSettings] = useState(initial);
    const [hydrated, setHydrated] = useState(false);

    useEffect(() => {
        const stored = persist ? readStored() : {};
        // only touch the settings when something was stored: a no-op update would still
        // re-render every consumer right after hydration (a long task on mobile)
        if (Object.keys(stored).length > 0) {
            setSettings((current) => ({ ...current, ...stored }));
        }
        setHydrated(true);
    }, [persist]);

    const update = useCallback(
        (patch: Partial<ExperienceSettings>) => {
            setSettings((current) => {
                const next = { ...current, ...patch };
                if (persist) {
                    try {
                        window.localStorage.setItem(
                            STORAGE_KEY,
                            JSON.stringify(next),
                        );
                    } catch {
                        // storage blocked: the setting still applies to this page
                    }
                }

                return next;
            });
        },
        [persist],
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
