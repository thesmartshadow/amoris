// The perfume: nearly clear, filled to 0.9 of the cavity. Only its meniscus moves:
// fragments above the tilted surface plane are discarded; back faces seen through the
// cut draw the surface, which catches the studio key.
uniform float uLevel;
uniform vec2 uTilt;
uniform vec3 uBody;        // gender-900, a trace of colour in the juice
uniform vec3 uSurface;
varying vec3 vLocal;
varying vec3 vNormalW;
varying vec3 vViewW;

void main() {
    float surface = uLevel + uTilt.x * vLocal.x + uTilt.y * vLocal.z;
    if (vLocal.y > surface) discard;
    float edge = 1.0 - smoothstep(0.0, 0.025, surface - vLocal.y);
    vec3 col = uBody;
    float a = 0.08 + edge * 0.35;
    if (!gl_FrontFacing) {
        float fres = pow(1.0 - abs(dot(vNormalW, vViewW)), 2.0);
        col = mix(uBody, uSurface, 0.4 + 0.4 * fres);
        a = 0.22 + 0.3 * fres;
    } else {
        col = mix(uBody, uSurface, edge);
    }
    gl_FragColor = vec4(col, a);
}
