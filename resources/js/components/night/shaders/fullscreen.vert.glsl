// Full-screen quad in clip space (PlaneGeometry 2 x 2), drawn behind the scene.
varying vec2 vUv;

void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 1.0, 1.0);
}
