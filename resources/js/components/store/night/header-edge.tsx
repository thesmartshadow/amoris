// P10a-fixes #2: the dark field meeting the paper. The old ombré mixed towards ivory's hue and
// read muddy (grey / mauve midtones) and dissolved the bottle standing in it. Variant C keeps the
// ombré but computes it right (OKLCH, one hue per gender, pre-computed stops:
// scripts/design/ombre.mjs) and keeps the bottle wholly on the dark field, on a floor.
// Geometry: components/night/edge.ts.
import { usePage } from '@inertiajs/react';
import {
    OMBRE_GEOMETRY,
    bandHeight,
    isPhoneWidth,
} from '@/components/night/edge';
import type { HeaderEdge } from '@/components/night/edge';
import { OMBRE } from '@/components/night/ombre.generated';

/** the store's edge until Ali's choice; the lab compares ?edge=ombre (C') / flat (D), local only */
const DEFAULT_EDGE: HeaderEdge = 'fade';

/** the edge this page draws (the server shares the lab's ?edge= in the local environment) */
export function useHeaderEdge(): HeaderEdge {
    const { nightDev } = usePage<{
        nightDev?: { edge?: HeaderEdge | null };
    }>().props;

    return nightDev?.edge ?? DEFAULT_EDGE;
}

/**
 * The pour curtain. The old fade: the ombré token over the whole screen. C: the destination
 * header itself (field, floor, the band at the header's rows, paper), so the reveal lands on
 * the same pixels.
 */
export function curtainBackground(
    to: 'men' | 'women' | 'unisex',
    edge: HeaderEdge,
    viewportWidth: number,
): string {
    // OLD and D: the pour is the ombré itself (in D the ombré lives only in the bottle and in
    // this motion); C': the destination header
    if (edge !== 'ombre') {
        return `var(--ombre-${to})`;
    }
    const phone = isPhoneWidth(viewportWidth);
    const g = OMBRE_GEOMETRY;
    const header = (to === 'unisex' ? g.headerUnisex : g.header)[
        phone ? 'phone' : 'desktop'
    ];
    const band = bandHeight(viewportWidth);
    const floor = 0;
    const s = OMBRE.systems[to];
    const at = (px: number) => `calc(${header}svh - ${px}px)`;
    const stops = s.header.map(
        (stop) => `${stop.hex} ${at(band * (1 - stop.at))}`,
    );

    return `linear-gradient(180deg, ${s.field} 0, ${s.field} ${at(band + floor)}, ${stops.join(', ')}, ${s.paper} ${header}svh)`;
}
