#version 300 es
// S0 filaments: one sprite per particle, sampled along the monogram's outline.
// aS = the particle's place along the path (0..1); aPos = its point in the monogram box.
in vec2 aPos;
in float aS;
in vec2 aJitter;
uniform vec2 uScale;       // monogram box → clip space
uniform vec2 uOffset;
uniform float uScatter;    // 0.02 while drawing, 0 once stamped
uniform float uSize;       // sprite size in px (core or halo pass)
uniform float uP;          // displayed progress
out float vHeat;           // 1 at the head, cooling along the tail
out float vLit;

void main() {
    float d = uP - aS;                       // how long ago the head passed this particle
    vLit = step(0.0, d);
    vHeat = exp(-max(d, 0.0) / 0.012);
    vec2 p = aPos + aJitter * uScatter * (0.4 + vHeat);
    gl_Position = vec4(p * uScale + uOffset, 0.0, 1.0);
    gl_PointSize = uSize * (1.0 + 0.8 * vHeat);
}
