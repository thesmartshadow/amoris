// Motion tokens (DESIGN §2/§10): the same durations and curves as tokens.css,
// in the units Motion and GSAP expect. Change them in both places or not at all.
export const dur = {
    1: 0.18,
    2: 0.32,
    3: 0.56,
    4: 0.9,
} as const;

export type CubicBezier = [number, number, number, number];

/** --ease-out: settles, never overshoots. */
export const easeOut: CubicBezier = [0.2, 0.7, 0.1, 1];
/** --ease-inout: symmetric, for things that travel. */
export const easeInOut: CubicBezier = [0.65, 0, 0.35, 1];

/** The same curves as GSAP strings (CustomEase is not needed: these are standard power curves). */
export const gsapEase = {
    out: 'power3.out',
    inOut: 'power2.inOut',
} as const;

/** Tween presets for Motion. Layout animations must always pass one of these explicitly. */
export const tween = {
    quick: { type: 'tween', duration: dur[1], ease: easeOut },
    base: { type: 'tween', duration: dur[2], ease: easeOut },
    surface: { type: 'tween', duration: dur[3], ease: easeOut },
    travel: { type: 'tween', duration: dur[3], ease: easeInOut },
} as const;
