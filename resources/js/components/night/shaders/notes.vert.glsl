// S3-B: the notes rise from the collar on fixed curved paths and come to rest on the
// double-Λ monogram (base = feet, heart = legs, top = apex). Scroll-scrubbed: uP runs
// both ways, so scrolling back returns them to the collar.
attribute vec3 aStart;
attribute vec3 aCtrl;
attribute float aDelay;
attribute vec3 aColor;
uniform float uP;
uniform float uSize;
uniform float uPixelRatio;
varying vec3 vColor;
varying float vAlpha;

void main() {
    float t = clamp((uP - aDelay) / (1.0 - 0.35), 0.0, 1.0);
    t = t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
    vec3 p = mix(mix(aStart, aCtrl, t), mix(aCtrl, position, t), t);
    vColor = aColor;
    vAlpha = smoothstep(0.0, 0.08, t);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * uPixelRatio * (6.0 / -mv.z);
}
