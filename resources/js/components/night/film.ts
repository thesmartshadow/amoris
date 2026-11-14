// The S1 unboxing as pure functions of film time (STORYBOARD v2, S1). One GSAP tween
// drives `store.film` linearly; every shot reads its own window and easing from here,
// so skipping is just jumping the time.
export const FILM_SECONDS = 4.4;

export type Ease = (x: number) => number;

/** GSAP-equivalent curves (power2/3, expo); none overshoots (DESIGN §3). */
export const ease = {
    p2Out: (x: number) => 1 - (1 - x) ** 2,
    p3Out: (x: number) => 1 - (1 - x) ** 3,
    p2InOut: (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2),
    p3InOut: (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2),
    expoInOut: (x: number) =>
        x <= 0
            ? 0
            : x >= 1
              ? 1
              : x < 0.5
                ? 2 ** (20 * x - 10) / 2
                : (2 - 2 ** (-20 * x + 10)) / 2,
} satisfies Record<string, Ease>;

/** 0..1 progress of `t` (seconds) through the window [fromMs, toMs]. */
export function shot(
    t: number,
    fromMs: number,
    toMs: number,
    curve: Ease = (x) => x,
): number {
    const x = (t * 1000 - fromMs) / (toMs - fromMs);

    return curve(Math.min(1, Math.max(0, x)));
}

export type FilmState = {
    crane: number;
    dolly: number;
    /** flap angles in radians, start side (men) and end side (women) */
    flapMen: number;
    flapWomen: number;
    /** 0..1 compartment light, follows the flap angle */
    spillMen: number;
    spillWomen: number;
    shafts: number;
    cradle: number;
    hingeMen: number;
    hingeWomen: number;
    /** key strip: parked on the stamp, then crossing to the end side's flap edge (0..1) */
    sweep: number;
    /** the key strip's intensity (0..1): on, then out after its crossing */
    key: number;
    /** the S2 lights (cursor strip, sweep spots) come on only once the bottles stand */
    s2Lights: number;
    worlds: number;
    /** flap → seam hand-off: seam lines grow 0..1, flaps fade 1..0 */
    seamLines: number;
    flaps: number;
    /** DOM cues (seconds) */
};

const FLAP_OPEN = Math.PI / 2;

export function filmAt(t: number): FilmState {
    const flapMen = shot(t, 1000, 2200, ease.p3InOut) * FLAP_OPEN;
    const flapWomen = shot(t, 1120, 2320, ease.p3InOut) * FLAP_OPEN;
    const sixty = Math.PI / 3;
    // the compartments' light and the shafts go out as the flaps hand over to the seam
    const fadeOut = shot(t, 3800, 4100, ease.p2InOut);

    return {
        crane: shot(t, 0, 1400, ease.p3InOut),
        dolly: shot(t, 2600, 4400, ease.p3InOut),
        flapMen,
        flapWomen,
        spillMen: Math.min(1, flapMen / sixty) * (1 - fadeOut),
        spillWomen: Math.min(1, flapWomen / sixty) * (1 - fadeOut),
        shafts: shot(t, 1250, 2050, ease.p2Out) * (1 - fadeOut),
        cradle: shot(t, 1700, 2300, ease.p3InOut),
        hingeMen: shot(t, 2200, 3600, ease.p3InOut),
        hingeWomen: shot(t, 2350, 3750, ease.p3InOut),
        sweep: shot(t, 450, 1300, ease.p2InOut),
        key: 1 - shot(t, 1300, 1550, ease.p2Out),
        s2Lights: shot(t, 3800, 4400, ease.p2InOut),
        worlds: shot(t, 2200, 3400, ease.p2InOut),
        seamLines: shot(t, 3800, 4100, ease.p3Out),
        flaps: 1 - shot(t, 3800, 4100),
    };
}

/** DOM cues of the film, in seconds (headline at flaps 25°, CTAs during the rise). */
export const FILM_CUES = { headline: 1.6, ctas: 2.6 } as const;
