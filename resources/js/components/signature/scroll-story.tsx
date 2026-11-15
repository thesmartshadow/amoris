// Scroll story building blocks (DESIGN §10, moment 3): the spine line that grows
// with page progress, section openers drawn as dieline marks, and the wrapper that
// loads the ScrollTrigger module only when motion is allowed.
import type { ReactNode } from 'react';
import { useEffect, useRef } from 'react';
import { whenIdle } from '@/lib/client-only';
import { useExperienceHydrated, useMotionSafe } from '@/lib/motion/experience';

export function ScrollStory({ children }: { children: ReactNode }) {
    const ref = useRef<HTMLDivElement>(null);
    const { reduced } = useMotionSafe();
    const hydrated = useExperienceHydrated();

    useEffect(() => {
        if (!hydrated || reduced || !ref.current) {
            return;
        }
        const root = ref.current;
        let stop: (() => void) | null = null;
        let cancelled = false;
        const cancelIdle = whenIdle(() => {
            void (
                import.meta.env.SSR
                    ? Promise.reject(new Error('client only'))
                    : import('./scroll-story-timeline')
            ).then(({ playScrollStory }) => {
                if (!cancelled) {
                    stop = playScrollStory(root);
                }
            });
        });

        return () => {
            cancelled = true;
            cancelIdle();
            stop?.();
        };
    }, [hydrated, reduced]);

    return (
        <div ref={ref} className="relative">
            <SpineProgress />
            {children}
        </div>
    );
}

/** The spine continues down the page as one foil hairline at the start gutter (desktop). */
function SpineProgress() {
    return (
        <span
            aria-hidden="true"
            className="pointer-events-none fixed inset-y-0 start-3 z-30 hidden w-px bg-foil-500/15 lg:block"
        >
            <span
                data-spine-progress=""
                className="absolute inset-0 origin-top bg-foil-500"
            />
        </span>
    );
}

// the opener moved to the store components in P04 (production + lab)
export { SectionOpener } from '@/components/store/section-opener';
