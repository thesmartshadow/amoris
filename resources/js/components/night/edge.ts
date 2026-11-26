// P10a-fixes #2, variant C "Ombré": the collection header's geometry, shared by the DOM
// (components/store/night/header-edge.tsx, night-sections.tsx), the pour curtain and the canvas
// (shaders/worlds.frag.glsl + ombre.frag.glsl). The stops themselves are generated
// (ombre.generated.ts, scripts/design/ombre.mjs). Pure: the 3D chunk imports it.
//
// From the top: the field (the bottle stands in it) · the dark floor under the bottle (its
// reflection) · the ombré band (floor → tinted paper, short) · the listing on that paper.

export type HeaderEdge = 'fade' | 'ombre';

/** phones = below Tailwind's lg (1024 px), as the DOM header's breakpoints */
export function isPhoneWidth(viewportWidth: number): boolean {
    return viewportWidth < 1024;
}

export const OMBRE_GEOMETRY = {
    /** the ombré band's height, CSS px */
    band: { phone: 64, desktop: 96 },
    /** the floor between the bottle's base and the band (its reflection lives here), CSS px */
    gap: { phone: 20, desktop: 56 },
    /** the floor's back edge (the horizon) above the bottle's base, CSS px */
    horizon: 16,
    /** header heights, svh: men / women (a bottle on its floor) and unisex (no bottle) */
    header: { phone: 46, desktop: 78 },
    headerUnisex: { phone: 38, desktop: 52 },
} as const;

export function bandHeight(viewportWidth: number): number {
    return OMBRE_GEOMETRY.band[
        isPhoneWidth(viewportWidth) ? 'phone' : 'desktop'
    ];
}

/** the canvas uniform: 0 = the old fade, 1 = the ombré */
export function edgeCode(edge: HeaderEdge): number {
    return edge === 'ombre' ? 1 : 0;
}
