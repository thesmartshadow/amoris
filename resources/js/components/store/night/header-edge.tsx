// P10a-fixes #2: where a gender's dark field meets the ivory paper (collection headers, the home
// paper sections' top band, the pour curtain). The ombré fade onto paper read muddy (grey/mauve
// midtones) and dissolved the bottle standing in it; the field now ends on a clean edge with a
// 1px foil hairline, and the bottle stands on the paper below it.
//   cut  (A) — a straight cut: the box's edge
//   flap (B) — a shallow tuck flap from the packaging dieline: angled shoulders, flat bottom
// One geometry for every place that draws it (components/night/edge.ts): the DOM field here
// (stills, reduced motion, unisex, the home band) and the canvas (worlds.frag.glsl).
import { usePage } from '@inertiajs/react';
import { useId } from 'react';
import { EDGE } from '@/components/night/edge';
import type { HeaderEdge } from '@/components/night/edge';
import { cn } from '@/lib/utils';

/** the store's edge until Ali's A/B choice; the lab compares with ?edge=cut|flap (local only) */
const DEFAULT_EDGE: HeaderEdge = 'fade';

/** the edge this page draws (the server shares the lab's ?edge= in the local environment) */
export function useHeaderEdge(): HeaderEdge {
    const { nightDev } = usePage<{
        nightDev?: { edge?: HeaderEdge | null };
    }>().props;

    return nightDev?.edge ?? DEFAULT_EDGE;
}

/**
 * The gender field over its container with the edge at the container's bottom (`data-gender` on
 * an ancestor). Flap: the flap hangs below the container by its depth. The hairline is drawn on
 * the edge itself; the content that should stand in front of it comes after it in the DOM.
 */
export function FieldEdge({
    edge,
    className,
}: {
    edge: Exclude<HeaderEdge, 'fade'>;
    className?: string;
}) {
    if (edge === 'cut') {
        return (
            <div
                aria-hidden
                className={cn(
                    'pointer-events-none absolute inset-0 border-b border-foil-500 bg-g-field',
                    className,
                )}
            />
        );
    }
    return (
        <div
            aria-hidden
            className={cn('pointer-events-none absolute inset-0', className)}
        >
            <div className="absolute inset-0 bg-g-field" />
            {/* the flap: angled shoulders down to a flat bottom (phones: shorter shoulders) */}
            <Flap shoulder={EDGE.flap.shoulder.phone} className="lg:hidden" />
            <Flap
                shoulder={EDGE.flap.shoulder.desktop}
                className="max-lg:hidden"
            />
        </div>
    );
}

/** Stretched to the width; the hairline is drawn 2px wide and clipped to the flap, so its
 *  inner 1px is the field's last pixel (as the cut's border-bottom and the canvas). */
function Flap({
    shoulder,
    className,
}: {
    shoulder: number;
    className: string;
}) {
    const id = useId();
    const s = shoulder * 100;
    const points = `0,0 100,0 ${100 - s},10 ${s},10`;

    return (
        <svg
            className={cn(
                'absolute inset-x-0 top-full h-4 w-full overflow-visible lg:h-7',
                className,
            )}
            viewBox="0 0 100 10"
            preserveAspectRatio="none"
        >
            <clipPath id={id}>
                <polygon points={points} />
            </clipPath>
            <polygon points={points} className="fill-g-field" />
            <polyline
                points={`0,0 ${s},10 ${100 - s},10 100,0`}
                clipPath={`url(#${id})`}
                className="fill-none stroke-foil-500"
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
            />
        </svg>
    );
}

/** the pour curtain: the flat field of the gender (no fade); the old ombré while 'fade' */
export function curtainBackground(
    to: 'men' | 'women' | 'unisex',
    edge: HeaderEdge,
): string {
    if (edge === 'fade') {
        return `var(--ombre-${to})`;
    }

    return to === 'men'
        ? 'var(--navy-900)'
        : to === 'women'
          ? 'var(--wine-900)'
          : 'var(--ink-900)';
}
