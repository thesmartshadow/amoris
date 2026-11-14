// The perfume: nearly clear, filled to 0.9 of the cavity. Only its meniscus moves:
// the surface is perpendicular to world up (uUp, in bottle space, tilted by the
// damped slosh); fragments above it are discarded; back faces seen through the cut
// draw the surface, which catches the studio key.
uniform vec3 uUp;
uniform vec3 uCentre;      // cavity centre, bottle space
uniform vec3 uHalf;        // cavity half extents
uniform float uFill;       // 0.8 = the plane sits at 80 % of the half-extent: 0.9 full
uniform vec2 uTilt;
uniform vec3 uBody;        // gender-900, a trace of colour in the juice
uniform vec3 uSurface;
uniform samplerCube uEnv;
varying vec3 vLocal;
varying vec3 vNormalW;
varying vec3 vViewW;

void main() {
    vec3 n = normalize(uUp + vec3(uTilt.x, 0.0, uTilt.y));
    float extent = dot(abs(n), uHalf);
    float height = dot(vLocal - uCentre, n) - uFill * extent;
    if (height > 0.0) discard;
    float edge = 1.0 - smoothstep(0.0, 0.025, -height);
    vec3 col = mix(uBody, uSurface, edge);
    float a = 0.08 + edge * 0.35;
    if (!gl_FrontFacing) {
        // seen from below (the camera sits under the shoulder) the meniscus is a mirror:
        // total internal reflection of the studio, so its 6° tilt reads as a bright line.
        // Round 4: only the band just under the surface mirrors. The far walls and the
        // floor of the cavity mirrored too, and at distance their thin env streaks broke
        // into dashed white lines (director r3) and milked the glass.
        float tir = 1.0 - smoothstep(0.0, 0.12, -height);
        vec3 r = reflect(-normalize(vViewW), normalize(vNormalW));
        col = mix(uBody, textureCube(uEnv, r).rgb * 1.6, 0.85 * tir);
        a = mix(0.08, 0.6, tir);
    }
    gl_FragColor = vec4(col, a);
}
