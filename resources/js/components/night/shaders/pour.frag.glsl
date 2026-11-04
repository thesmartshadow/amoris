// S2.P — the ombré pour (STORYBOARD v3). Drawn over the scene on the same canvas.
// uFront: the colour's front falling from the top (0 → 1.15 of the height), with a viscous
// lip and a 1.5 px foil line (the seam's foil edge, turned horizontal). uDim darkens what
// the front has not reached (the world dims so the pour reads). uClear: the ombré's clear
// end rises until it rests at the collection header's stops (62 / 73 / 86 % of its height).
uniform vec2 uResolution;
uniform float uFront;
uniform float uClear;
uniform float uDim;
uniform float uHeader;     // header height as a fraction of the viewport
uniform float uFadeAll;    // collection cut in underneath (same ombré): the overlay dissolves
uniform float uAlphaMul;   // round 4: the objects pass fades off the chosen bottle (1 − show)
uniform vec3 uTop;         // gender-950
uniform vec3 uMid;         // gender-900
uniform vec3 uFoil;
varying vec2 vUv;

float hash(float n) { return fract(sin(n) * 43758.5453); }
float noise(float x) {
    float i = floor(x);
    float f = fract(x);
    return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f));
}

void main() {
    float yt = 1.0 - vUv.y;                       // 0 at the top
    float px = 1.0 / uResolution.y;
    // a static lip shape that travels with the front (never animates on its own)
    float lip = (noise(vUv.x * 7.0) - 0.5) * 0.03 + (noise(vUv.x * 19.0 + 3.0) - 0.5) * 0.008;
    float edge = uFront + lip * smoothstep(0.0, 0.2, uFront) * (1.0 - smoothstep(1.0, 1.15, uFront));
    float inside = 1.0 - smoothstep(edge - px, edge + px, yt);

    vec3 field = mix(uTop, uMid, smoothstep(0.0, 0.3 * uHeader, yt));
    // the clear end rising: opaque above a, clear below b
    // round 4: the stops start just below the screen edge, so the whole rise is on screen
    float a = mix(1.0, 0.62 * uHeader, uClear);
    float m = mix(1.04, 0.73 * uHeader, uClear);
    float b = mix(1.08, 0.86 * uHeader, uClear);
    float alpha = yt < m ? 1.0 - 0.55 * smoothstep(a, m, yt) : 0.45 * (1.0 - smoothstep(m, b, yt));
    alpha *= inside;

    // the foil lip line while the front is falling
    float line = (1.0 - smoothstep(0.0, 1.5 * px, abs(yt - edge))) * step(uFront, 1.12) * step(0.001, uFront);
    vec3 col = mix(field, uFoil, line * 0.7);
    alpha = max(alpha, line * 0.7);

    // outside the pour, the world dims
    if (inside > 0.5 || line > 0.01) {
        gl_FragColor = vec4(col, alpha * (1.0 - uFadeAll) * uAlphaMul);
    } else {
        gl_FragColor = vec4(0.0, 0.0, 0.0, uDim * uAlphaMul);
    }
}
