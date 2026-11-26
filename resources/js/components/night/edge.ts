// P10a-fixes #2: the header edge's geometry, shared by the DOM field
// (components/store/night/header-edge.tsx) and the canvas (shaders/worlds.frag.glsl), so the
// LOW ↔ MID switch and a lost context never move the edge. Pure: the 3D chunk imports it.

export type HeaderEdge = 'fade' | 'cut' | 'flap';

export const EDGE = {
    /** the field ends at this fraction of the collection header's height */
    at: 0.7,
    flap: {
        /** how far the flap hangs below the edge, CSS px (phones < 1024 px wide) */
        depth: { phone: 16, desktop: 28 },
        /** each angled shoulder spans this fraction of the width */
        shoulder: 0.12,
    },
} as const;

export function flapDepth(viewportWidth: number): number {
    return viewportWidth < 1024
        ? EDGE.flap.depth.phone
        : EDGE.flap.depth.desktop;
}

/** the canvas uniform: 0 = fade, 1 = cut, 2 = flap */
export function edgeCode(edge: HeaderEdge): number {
    return edge === 'cut' ? 1 : edge === 'flap' ? 2 : 0;
}
