// P10a-fixes #2, variant C: the collection header's ombré band and the paper under it, drawn
// after the floor (and its reflection) and before the pour, so nothing covers the band. The
// stops are pre-computed in OKLCH (scripts/design/ombre.mjs) and arrive tone-mapped like the
// paper; between close stops a straight mix cannot leave the hue.
uniform vec2 uResolution;   // CSS px
uniform float uOn;          // 1 on a collection page in C, outside a pour
uniform float uBandTop;     // CSS px from the top (the DOM band's rows at scroll 0)
uniform float uBandBottom;
uniform vec3 uStops[12];
uniform vec3 uPaper;
varying vec2 vUv;

float hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
    float ypx = (1.0 - vUv.y) * uResolution.y;
    if (uOn < 0.5 || ypx < uBandTop) {
        discard;
    }
    float t = clamp((ypx - uBandTop) / max(uBandBottom - uBandTop, 1.0), 0.0, 1.0);
    float f = t * 11.0;
    vec3 c = uStops[11];
    for (int k = 0; k < 11; k++) {
        if (f >= float(k) && f < float(k + 1)) {
            c = mix(uStops[k], uStops[k + 1], f - float(k));
        }
    }
    if (ypx >= uBandBottom) {
        c = uPaper;
    }
    // ≤ 2 % neutral grain: breaks 8-bit banding without moving the hue
    c *= 1.0 + (hash(gl_FragCoord.xy) - 0.5) * 0.012;
    gl_FragColor = vec4(c, 1.0);
}
