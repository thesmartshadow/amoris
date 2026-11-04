// Round 4 (director r4: the collection header's paper was RGB 235,230,223 on the canvas next
// to the DOM paper at 246,241,233). The canvas goes through Khronos PBR Neutral tone mapping,
// which compresses everything above 0.76. inverseNeutral() finds the linear colour that the
// tone curve maps back onto the token, so canvas paper and DOM paper meet without a step.
// (Bloom is off on paper, so the > 1.0 pre-image never glows.)
import { Color } from 'three';

const START = 0.8 - 0.04;
const DESATURATION = 0.15;

/** Khronos PBR Neutral (three.js / postprocessing NEUTRAL), linear in → linear out */
export function neutral(c: Color): Color {
    const out = c.clone();
    const x = Math.min(out.r, out.g, out.b);
    const offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
    out.r -= offset;
    out.g -= offset;
    out.b -= offset;
    const peak = Math.max(out.r, out.g, out.b);
    if (peak < START) {
        return out;
    }
    const d = 1 - START;
    const newPeak = 1 - (d * d) / (peak + d - START);
    out.multiplyScalar(newPeak / peak);
    const g = 1 - 1 / (DESATURATION * (peak - newPeak) + 1);

    return out.lerp(new Color(newPeak, newPeak, newPeak), g);
}

/** the linear colour whose Neutral tone-mapped value is `target` (fixed-point iteration) */
export function inverseNeutral(target: Color): Color {
    const x = target.clone();
    for (let i = 0; i < 40; i++) {
        const y = neutral(x);
        x.r = Math.max(0, x.r + (target.r - y.r));
        x.g = Math.max(0, x.g + (target.g - y.g));
        x.b = Math.max(0, x.b + (target.b - y.b));
    }

    return x;
}
