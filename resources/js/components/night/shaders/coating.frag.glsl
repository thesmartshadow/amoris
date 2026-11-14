// The ombré coating on the inside of the glass (DESIGN §1b): rigid in bottle space,
// colour at the top fading to clear. uDrain (S3) clears it from the top down.
uniform float uTint;
uniform float uDrain;
uniform vec3 uTop;         // gender-950
uniform vec3 uMid;         // gender-900
uniform vec3 uStops;       // full / half / clear, fraction of body height from the top
uniform float uBodyH;
varying vec3 vLocal;
varying vec3 vNormalW;
varying vec3 vViewW;

void main() {
    float f = (uBodyH - vLocal.y) / uBodyH;
    float a = 1.0 - smoothstep(uStops.x, uStops.z, f);
    a *= mix(1.0, 0.55, smoothstep(uStops.x, uStops.y, f));
    a *= uTint * smoothstep(uDrain - 0.08, uDrain, f);
    vec3 col = mix(uTop, uMid, smoothstep(0.0, uStops.x, f));
    // each coated wall tints half: front + back together give the measured colour
    gl_FragColor = vec4(col, a * 0.72);
}
