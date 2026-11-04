// Ombré liquid with a wobbling surface (STORYBOARD S2): fragments above the tilted
// surface plane are discarded; back faces seen through the cut draw the surface.
uniform float uLevel;      // surface height (bottle space)
uniform vec2 uTilt;        // surface slope along x and z (damped oscillator)
uniform float uTint;       // 1 = ombré, 0 = clear (S3 "glass goes clear")
uniform float uDrain;      // 0..1 front of the draining tint, top -> bottom of the body
uniform vec3 uTop;         // gender-950
uniform vec3 uMid;         // gender-900
uniform vec3 uSurface;     // the surface catches the studio key
uniform vec3 uStops;       // ombré full / half / clear, fraction of body height from the top
uniform float uBodyH;
varying vec3 vLocal;
varying vec3 vNormalW;
varying vec3 vViewW;

void main() {
    float surface = uLevel + uTilt.x * vLocal.x + uTilt.y * vLocal.z;
    if (vLocal.y > surface) discard;

    float f = (uBodyH - vLocal.y) / uBodyH;          // 0 at the top of the body
    float a = 1.0 - smoothstep(uStops.x, uStops.z, f);
    a *= mix(1.0, 0.55, smoothstep(uStops.x, uStops.y, f));
    a *= uTint * smoothstep(uDrain - 0.08, uDrain, f);
    vec3 col = mix(uTop, uMid, smoothstep(0.0, uStops.x, f));

    if (!gl_FrontFacing) {
        // the liquid's surface, seen from above or through the glass
        float fres = pow(1.0 - abs(dot(vNormalW, vViewW)), 2.0);
        col = mix(col * 1.4, uSurface, 0.25 + 0.35 * fres);
        a = max(a, 0.55 * uTint);
    }
    gl_FragColor = vec4(col, a * 0.94);
}
