// Live quality (owner decision, 2026-11-16): the live 3D scene is the experience for everyone
// who can run it. Phones start at MID, desktops at HIGH; the canvas measures its real frame
// times and steps DOWN this ladder one rung at a time, cheapest changes first, keeping the
// same look. LOW (stills) is only the last resort after the floor still fails — or for hard
// reasons decided before the canvas exists (no WebGL2, Save-Data, reduced motion, 3D off).
export type Quality = {
    tier: 'high' | 'mid';
    /** device-pixel-ratio ceiling for the canvas */
    dpr: number;
    /** 'lite' drops bloom (tone mapping and vignette stay: the night keeps its look) */
    post: 'full' | 'lite';
    /** share of the notes' particles (S3 C) */
    notes: number;
};

export const LADDER: readonly Quality[] = [
    { tier: 'high', dpr: 1.75, post: 'full', notes: 1 }, // 0  strong desktop GPU
    { tier: 'high', dpr: 1.5, post: 'full', notes: 1 }, // 1
    { tier: 'high', dpr: 1.25, post: 'full', notes: 1 }, // 2  weaker desktop start
    { tier: 'mid', dpr: 1.5, post: 'full', notes: 1 }, // 3  phones start here
    { tier: 'mid', dpr: 1.25, post: 'full', notes: 1 }, // 4  weak phone start
    { tier: 'mid', dpr: 1, post: 'full', notes: 1 }, // 5
    { tier: 'mid', dpr: 1, post: 'lite', notes: 0.6 }, // 6
    { tier: 'mid', dpr: 0.85, post: 'lite', notes: 0.4 }, // 7
    { tier: 'mid', dpr: 0.75, post: 'lite', notes: 0.3 }, // 8  floor: still failing → LOW
];

export const MID_START = 3;
export const FLOOR = LADDER.length - 1;

/** the rung a forced lab/debug tier pins (no live stepping) */
export const PINNED: Record<'high' | 'mid', number> = {
    high: 0,
    mid: MID_START,
};

/** the next rung that actually changes something on this screen (a 1× display has no
 *  1.75 → 1.5 → 1.25 DPR steps to take) */
export function nextRung(level: number, deviceDpr: number): number {
    const effective = (q: Quality) =>
        `${q.tier}|${Math.min(q.dpr, deviceDpr)}|${q.post}|${q.notes}`;
    const now = effective(LADDER[level]);
    for (let next = level + 1; next <= FLOOR; next += 1) {
        if (effective(LADDER[next]) !== now) {
            return next;
        }
    }

    return level;
}

export type QualityStep = {
    /** ms since navigation start */
    at: number;
    from: number;
    /** -1 = LOW (the stills) */
    to: number;
    reason: 'slow' | 'floor' | 'context-lost';
    /** p75 frame time / intended interval of the window that decided it */
    ratio: number;
};
