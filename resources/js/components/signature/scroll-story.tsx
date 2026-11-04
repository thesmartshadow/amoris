// Scroll story building blocks (DESIGN §10, moment 3): the spine line that grows
// with page progress, section openers drawn as dieline marks, and the wrapper that
// loads the ScrollTrigger module only when motion is allowed.
import type { ReactNode } from 'react';
import { useEffect, useRef } from 'react';
import { Monogram } from '@/components/brand/logo';
import { whenIdle } from '@/lib/client-only';
import { useExperienceHydrated, useMotionSafe } from '@/lib/motion/experience';
import { cn } from '@/lib/utils';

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

/** A dimension tick (├ / ┤), fixed size: drawn with the line. */
function Tick() {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 2 12"
            className="h-3 w-0.5 shrink-0 overflow-visible text-foil-ink"
        >
            <path
                data-dieline=""
                d="M1 0 V12"
                stroke="currentColor"
                strokeWidth="1"
                fill="none"
            />
        </svg>
    );
}

/**
 * Section opener in the spine idiom: monogram + Latin index, then the packaging's
 * dimension line (├──────┤) drawn to the end edge, then the action.
 */
export function SectionOpener({
    index,
    action,
    tone = 'paper',
    className,
}: {
    index: string;
    action?: ReactNode;
    tone?: 'paper' | 'field';
    className?: string;
}) {
    const ink = tone === 'paper' ? 'text-foil-ink' : 'text-foil-500';

    return (
        <div
            data-opener=""
            className={cn(
                'grid grid-cols-[auto_1fr_auto] items-center gap-4',
                className,
            )}
        >
            <span data-index="" className={cn('flex items-center gap-3', ink)}>
                <Monogram title="" className="h-6 w-auto" />
                <span lang="en" className="label-caps text-sm">
                    {index}
                </span>
            </span>
            <span
                aria-hidden="true"
                className={cn('flex min-w-0 items-center', ink)}
            >
                <Tick />
                <svg
                    viewBox="0 0 1000 12"
                    preserveAspectRatio="none"
                    // without w-full the viewBox gives the svg a 1000px intrinsic width (overflow at 390)
                    className="h-3 w-full min-w-0 flex-1"
                >
                    <path
                        data-dieline=""
                        d="M0 6 H1000"
                        stroke="currentColor"
                        strokeOpacity="0.6"
                        strokeWidth="1"
                        fill="none"
                    />
                </svg>
                <Tick />
            </span>
            {action}
        </div>
    );
}
