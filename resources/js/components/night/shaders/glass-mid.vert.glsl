// MID tier glass: no transmission pass; refraction and reflection come from the
// world's environment cube.
varying vec3 vNormalW;
varying vec3 vViewW;

void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewW = normalize(cameraPosition - world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
}
