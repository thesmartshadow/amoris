// S3 scroll story + S4 collection as pure functions of scroll progress (STORYBOARD v3).
// The camera rides a Catmull-Rom spline through the chapter keys with a move – hold rhythm;
// S4 orbits the plinths with scroll (never idle). x values are written for Arabic (start
// side = +x) and mirrored for English.
import { CatmullRomCurve3, MathUtils, Vector3 } from 'three';
import { ease } from './film';

/** scroll progress → spline parameter: keys at 0, .2, .4 (control), .6, .8, 1 with holds */
const RHYTHM: [number, number][] = [
    [0, 0],
    [0.1, 0],
    [0.22, 0.2],
    [0.32, 0.2],
    // A → A′ swings wide of the print through a control point (no whip across the face)
    [0.37, 0.4],
    [0.42, 0.6],
    [0.52, 0.6],
    [0.64, 0.8],
    [0.8, 0.8],
    [1, 1],
];

export function storyParam(p: number): number {
    for (let i = 1; i < RHYTHM.length; i++) {
        const [p1, u1] = RHYTHM[i];
        const [p0, u0] = RHYTHM[i - 1];
        if (p <= p1) {
            const x = (p - p0) / Math.max(p1 - p0, 1e-6);

            return u0 + (u1 - u0) * ease.p2InOut(MathUtils.clamp(x, 0, 1));
        }
    }

    return 1;
}

/** orbit centre at the bottles' mid-height on the plinths (0.9 + 1.31) */
export const S4 = { centre: new Vector3(0, 2.0, -2), elevation: 12 } as const;

/** S4 orbit: azimuth −20° → +20°, radius 10 → 8.6, elevation 12° (phone: radius 17). */
export function orbit(
    s4: number,
    mirror: number,
    phone: boolean,
    out: Vector3,
): Vector3 {
    const a = MathUtils.degToRad(MathUtils.lerp(-20, 20, s4)) * mirror;
    const r = phone ? 17 : MathUtils.lerp(10, 8.6, s4);

    return out.set(
        S4.centre.x + r * Math.sin(a),
        S4.centre.y + r * Math.sin(MathUtils.degToRad(S4.elevation)),
        S4.centre.z + r * Math.cos(a),
    );
}

export type StoryCurves = { pos: CatmullRomCurve3; target: CatmullRomCurve3 };

/** Chapter keys: rest → A shoulder → A′ base → B notes → S4's first orbit key. */
export function storyCurves(
    rest: { pos: Vector3; target: Vector3 },
    mirror: number,
    phone: boolean,
): StoryCurves {
    const s4Start = orbit(0, mirror, phone, new Vector3());
    const keys: [Vector3, Vector3][] = [
        [rest.pos.clone(), rest.target.clone()],
        [new Vector3(1.4 * mirror, 2.3, 2.2), new Vector3(0, 2.1, 0)],
        [new Vector3(-0.2 * mirror, 1.6, 3.6), new Vector3(0, 1.2, 0)],
        [new Vector3(-1.6 * mirror, 0.5, 1.9), new Vector3(0, 0.3, 0)],
        // round 4: further back and higher, so the monogram's apex frame clears the fixed
        // store header (it was cut under it)
        [new Vector3(0, 2.6, 8.4), new Vector3(0, 2.55, 0)],
        [s4Start, S4.centre.clone()],
    ];
    // phone: every story key further out and wider (fov 32), labels below the bottle
    const pos = keys.map(([p, t], i) =>
        phone && i > 0 && i < 5
            ? t.clone().add(p.clone().sub(t).multiplyScalar(1.45))
            : p,
    );

    return {
        pos: new CatmullRomCurve3(pos, false, 'centripetal'),
        target: new CatmullRomCurve3(
            keys.map(([, t]) => t),
            false,
            'centripetal',
        ),
    };
}

const step = (a: number, b: number, x: number) => MathUtils.smoothstep(x, a, b);

/** What the story bottles and their glass do at scroll progress p. */
export function storyStage(p: number) {
    return {
        /** the story bottle steps to centre, the other leaves */
        centre: step(0, 0.1, p),
        /** the story world fills the frame, then the seam returns for the plinths */
        fill: step(0.02, 0.12, p) * (1 - step(0.85, 1, p)),
        /** B: the coating clears top → bottom, refills after */
        drain: 1.1 * step(0.52, 0.64, p) * (1 - step(0.82, 0.95, p)),
        /** B: the notes rise and settle into the double Λ, then return to the collar */
        notes: step(0.56, 0.76, p) * (1 - step(0.82, 0.94, p)),
        /** B → S4: bottles move to their plinths */
        plinths: step(0.8, 1, p),
    };
}
