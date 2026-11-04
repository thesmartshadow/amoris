// A light shaft rising out of an open compartment: an open-ended box, additive.
varying vec3 vPos;
varying vec3 vNormalW;
varying vec3 vViewW;

void main() {
    vPos = position;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewW = normalize(cameraPosition - world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
}
