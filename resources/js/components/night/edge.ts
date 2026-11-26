// P10a-fixes #2: the collection header's geometry for the lab variants (OLD fade, C' ombré onto
// ivory, D flat), shared by the DOM
// (components/store/night/header-edge.tsx, night-sections.tsx), the pour curtain and the canvas
// (shaders/worlds.frag.glsl + ombre.frag.glsl). The stops themselves are generated
// (ombre.generated.ts, scripts/design/ombre.mjs). Pure: the 3D chunk imports it.
//
// From the top: the field (the bottle stands in it) · the dark floor under the bottle (its
// reflection) · the ombré band (floor → tinted paper, short) · the listing on that paper.

/** fade = the store today (OLD) · ombre = C' (OKLCH ombré landing on ivory, comparison only) ·
 *  flat = D (no page gradient: a flat field, a straight cut with a foil hairline, ivory paper) */
export type HeaderEdge = 'fade' | 'ombre' | 'flat';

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

/** D: the field ends just under the bottle's floor (its base ≈ 35.5 % / 61 % of the screen, its
 *  reflection below it), so the first product row starts in the first phone screen */
export const FLAT_GEOMETRY = {
    header: { phone: 39, desktop: 66 },
    headerUnisex: { phone: 30, desktop: 44 },
} as const;

export function bandHeight(viewportWidth: number): number {
    return OMBRE_GEOMETRY.band[
        isPhoneWidth(viewportWidth) ? 'phone' : 'desktop'
    ];
}

/** the canvas uniform: 0 = the old fade, 1 = C' (ombré), 2 = D (flat) */
export function edgeCode(edge: HeaderEdge): number {
    return edge === 'ombre' ? 1 : edge === 'flat' ? 2 : 0;
}
