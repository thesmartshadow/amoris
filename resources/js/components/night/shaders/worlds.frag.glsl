// S2 "Two Worlds": the frame split by a viscous seam. Start side = men's navy night,
// end side = women's wine dusk (STORYBOARD S2). Colours arrive as token uniforms.
uniform vec2 uResolution;
uniform float uSeam;        // seam base, 0..1 of the width
uniform float uBulgeY;      // pointer y of the last push, 0..1 (bottom = 0)
uniform float uBulgeAmp;    // signed horizontal push, fraction of the width
uniform float uSpine;       // spine band width in px (the box's fold)
uniform float uMenRight;    // 1 in RTL (men = start = right), 0 in LTR
uniform float uWorlds;      // 0 = the navy void of S0/S1, 1 = both worlds lit
uniform float uHorizon;     // 0..1 height of the floor line
uniform vec3 uNavy950;
uniform vec3 uNavy900;
uniform vec3 uNavy600;
uniform vec3 uWine950;
uniform vec3 uWine900;
uniform vec3 uFoilShadow;
uniform vec3 uFoil500;
uniform vec3 uInk900;
uniform float uCollection;  // 1 = a collection page: its header ombré over paper
uniform float uCollectionMen;
uniform float uHeader;      // header height, fraction of the viewport
uniform vec3 uIvory50;
// P06 step 0: the collection header's colours, tone-mapped back onto their tokens (like the
// paper) so the canvas meets the DOM chrome (--navy-900) without a step
uniform vec3 uHeadNavy;
uniform vec3 uHeadWine950;
uniform vec3 uHeadWine900;
uniform float uSeamGrow;    // S1 hand-off: the foil lines grow from the floor up, 0..1
// P10a-fixes: the header's edge (components/store/night/header-edge.tsx: one geometry for the
// DOM and the canvas). 0 = the ombré fade, 1 = a straight cut, 2 = a tuck flap
uniform float uEdge;
uniform float uEdgeAt;      // the field ends at this fraction of the header
uniform float uFlapDepth;   // CSS px the flap hangs below the edge
uniform float uShoulder;    // each flap shoulder spans this fraction of the width
uniform float uDpr;         // drawing-buffer px per CSS px (anti-aliasing width)
uniform vec3 uFoot;         // the bottle's foot: CSS px (x, y from the top) + half width
uniform vec3 uInk900Paper;  // the contact shadow's ink, tone-mapped like the paper
uniform vec3 uFoilLine;     // the hairline's foil-500, tone-mapped like the paper
varying vec2 vUv;

vec3 night(float y) {
    vec3 c = mix(uNavy900, uNavy950, smoothstep(uHorizon, 1.0, y));
    // a cool line of light on the horizon
    c += uNavy600 * 0.12 * exp(-pow((y - uHorizon) * 18.0, 2.0));
    return c;
}

vec3 dusk(float y) {
    vec3 c = mix(uWine900, uWine950, smoothstep(uHorizon, 1.0, y));
    // the last warm band of dusk, low on the horizon
    c += uFoilShadow * 0.10 * exp(-pow((y - uHorizon - 0.05) * 9.0, 2.0));
    return c;
}

void main() {
    vec2 px = vUv * uResolution;
    float y = vUv.y;
    // still meniscus at rest; pushes add a gaussian bulge at the pointer's height
    float seam = uSeam + 0.004 * (1.0 - pow(2.0 * y - 1.0, 2.0))
        + uBulgeAmp * exp(-pow((y - uBulgeY) / 0.18, 2.0));
    float d = px.x - seam * uResolution.x;          // px from the seam centre
    float halfSpine = uSpine * 0.5;
    float aa = 1.0;

    // which side is men's: right of the spine in RTL, left in LTR
    float right = smoothstep(halfSpine - aa, halfSpine + aa, d);
    float left = 1.0 - smoothstep(-halfSpine - aa, -halfSpine + aa, d);
    float menMask = mix(left, right, uMenRight);
    float womenMask = mix(right, left, uMenRight);
    float spineMask = clamp(1.0 - menMask - womenMask, 0.0, 1.0);

    vec3 col = night(y) * menMask + dusk(y) * womenMask + uInk900 * spineMask;
    // the two foil fold lines on the spine edges
    float lines = (1.0 - smoothstep(0.0, 1.2, abs(abs(d) - halfSpine))) ;
    lines *= smoothstep(-0.01, 0.0, mix(-0.05, 1.02, uSeamGrow) - y);
    col = mix(col, uFoil500, lines * 0.85);

    // collection: the header is the gender's ombré (62 / 73 / 86 %) fading onto paper
    float yt = 1.0 - y;
    // men: the field continues the chrome's navy-900 (no darker band under the header)
    vec3 top = mix(uHeadWine950, uHeadNavy, uCollectionMen);
    vec3 mid = mix(uHeadWine900, uHeadNavy, uCollectionMen);
    vec3 header;
    if (uEdge < 0.5) {
        header = mix(top, mid, smoothstep(0.0, 0.3 * uHeader, yt));
        header = mix(header, uIvory50, smoothstep(0.62 * uHeader, 0.86 * uHeader, yt));
    } else {
        // a flat field (no midtones) ending on a hard edge with a 1 CSS px foil hairline,
        // the paper below; the bottle stands on it over a soft contact shadow. Units: CSS px
        // (uResolution is the CSS size); anti-aliasing is one drawing-buffer px (1 / uDpr).
        float ypx = yt * uResolution.y;                     // CSS px from the top
        float edge = uEdgeAt * uHeader * uResolution.y;
        float slope = 0.0;
        if (uEdge > 1.5) {
            float sw = uShoulder * uResolution.x;
            float fromSide = min(px.x, uResolution.x - px.x);
            edge += uFlapDepth * clamp(fromSide / sw, 0.0, 1.0);
            slope = fromSide < sw ? uFlapDepth / sw : 0.0;
        }
        // signed distance to the edge, across it (the shoulders are slanted)
        float dist = (ypx - edge) / sqrt(1.0 + slope * slope);
        float aa = 0.5 / uDpr;
        header = mix(mid, uIvory50, smoothstep(-aa, aa, dist));
        // one spec with the DOM stills (night-sections.tsx): touching the base, ~10 px tall
        float foot = exp(-pow((px.x - uFoot.x) / (uFoot.z * 0.9), 2.0)
            - pow((ypx - uFoot.y) / 6.0, 2.0));
        header = mix(header, uInk900Paper, 0.42 * foot * step(aa, dist));
        // the hairline is the field's last CSS px (as the DOM's border-bottom)
        float hair = smoothstep(-1.0 - aa, -1.0 + aa, dist) * (1.0 - smoothstep(-aa, aa, dist));
        header = mix(header, uFoilLine, hair);
    }
    col = mix(col, header, uCollection);

    // before the worlds are lit (S0/S1) the frame is the navy void
    col = mix(uNavy950, col, uWorlds);
    gl_FragColor = vec4(col, 1.0);
}
