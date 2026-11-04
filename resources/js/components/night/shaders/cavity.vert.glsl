// The perfume inside the cavity. vLocal is in the bottle's space (body from y = 0 to 2):
// the liquid mesh sits at uOffset inside the bottle group.
uniform vec3 uOffset;
varying vec3 vLocal;
varying vec3 vNormalW;
varying vec3 vViewW;

void main() {
    vLocal = position + uOffset;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewW = normalize(cameraPosition - world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
}
