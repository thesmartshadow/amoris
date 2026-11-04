#version 300 es
// Foil light: hot core at the head (foil-300), cooling to foil-500 then foil-shadow along
// the tail. Additive; the halo pass at a large size and low alpha is the bloom.
precision highp float;
in float vHeat;
in float vLit;
uniform vec3 uHot;
uniform vec3 uFoil;
uniform vec3 uCool;
uniform float uAlpha;
out vec4 outColor;

void main() {
    vec2 c = gl_PointCoord * 2.0 - 1.0;
    float g = exp(-dot(c, c) * 3.5);
    vec3 col = mix(uCool, uFoil, smoothstep(0.0, 0.3, vHeat));
    col = mix(col, uHot, smoothstep(0.3, 1.0, vHeat));
    float a = g * vLit * uAlpha * (0.55 + 0.45 * vHeat);
    outColor = vec4(col * a, a);
}
