// The key strip's beam entering the compartment and the lining's bounce leaving it:
// bright at the mouth, gone by its top, soft at the silhouette edges.
uniform vec3 uColor;
uniform float uStrength;   // 0..0.35
uniform float uHeight;
varying vec3 vPos;
varying vec3 vNormalW;
varying vec3 vViewW;

void main() {
    float h = clamp(vPos.y / uHeight + 0.5, 0.0, 1.0);
    float fall = pow(1.0 - h, 2.2);
    float facing = abs(dot(normalize(vNormalW), normalize(vViewW)));
    float a = fall * facing * uStrength;
    gl_FragColor = vec4(uColor * a, a);
}
