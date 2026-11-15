// Section opener (DESIGN §4 spine idiom), shared by the storefront and the lab.
import type { ReactNode } from 'react';
import { Monogram } from '@/components/brand/logo';
import { cn } from '@/lib/utils';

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
                // without an action the dimension line runs to the end edge (critic P04 D4)
                'grid items-center gap-4',
                action ? 'grid-cols-[auto_1fr_auto]' : 'grid-cols-[auto_1fr]',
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
