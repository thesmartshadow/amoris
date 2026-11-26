// P10a-fixes #2: the header edge's geometry, shared by the DOM field
// (components/store/night/header-edge.tsx) and the canvas (shaders/worlds.frag.glsl), so the
// LOW ↔ MID switch and a lost context never move the edge. Pure: the 3D chunk imports it.

export type HeaderEdge = 'fade' | 'cut' | 'flap';

export const EDGE = {
    /** the field ends at this fraction of the collection header's height; desktop sits higher
     *  so the edge clears the bottle's printed band (EAU DE PARFUM · 50 ml) by ≥ 16 px */
    at: { phone: 0.7, desktop: 0.64 },
    flap: {
        /** how far the flap hangs below the edge, CSS px */
        depth: { phone: 16, desktop: 28 },
        /** each angled shoulder spans this fraction of the width (phones: the bottle stands
         *  near the end side, so a short shoulder) */
        shoulder: { phone: 0.06, desktop: 0.12 },
    },
} as const;

/** phones = below Tailwind's lg (1024 px), as the DOM header's breakpoints */
function size(viewportWidth: number): 'phone' | 'desktop' {
    return viewportWidth < 1024 ? 'phone' : 'desktop';
}

export function edgeAt(viewportWidth: number): number {
    return EDGE.at[size(viewportWidth)];
}

export function flapDepth(viewportWidth: number): number {
    return EDGE.flap.depth[size(viewportWidth)];
}

export function flapShoulder(viewportWidth: number): number {
    return EDGE.flap.shoulder[size(viewportWidth)];
}

/** the canvas uniform: 0 = fade, 1 = cut, 2 = flap */
export function edgeCode(edge: HeaderEdge): number {
    return edge === 'cut' ? 1 : edge === 'flap' ? 2 : 0;
}
