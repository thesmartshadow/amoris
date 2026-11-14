// Additive light inside the thick base: the studio refracted through 0.42 units of glass
// (dim, so it reads clear, never milky) and a fresnel rim on its faces, so the edges catch
// light like thick glass. No horizontal line: it crossed the "50 ml" print.
uniform samplerCube uEnv;
varying vec3 vNormalW;
varying vec3 vViewW;

void main() {
    vec3 n = normalize(vNormalW) * (gl_FrontFacing ? 1.0 : -1.0);
    vec3 i = -normalize(vViewW);
    float cosT = max(dot(n, -i), 0.0);
    float fresnel = pow(1.0 - cosT, 4.0);
    vec3 refracted = textureCube(uEnv, refract(i, n, 1.0 / 1.5)).rgb;
    vec3 reflected = textureCube(uEnv, reflect(i, n)).rgb;
    gl_FragColor = vec4(refracted * 0.16 + reflected * fresnel * 0.35, 1.0);
}
