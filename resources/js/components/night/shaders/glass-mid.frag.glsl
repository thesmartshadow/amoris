uniform samplerCube uEnv;
uniform float uIor;
uniform float uOpacity;
varying vec3 vNormalW;
varying vec3 vViewW;

void main() {
    vec3 n = normalize(vNormalW) * (gl_FrontFacing ? 1.0 : -1.0);
    vec3 i = -normalize(vViewW);
    float cosT = max(dot(n, -i), 0.0);
    float fresnel = 0.04 + 0.96 * pow(1.0 - cosT, 5.0);
    vec3 reflected = textureCube(uEnv, reflect(i, n)).rgb;
    vec3 refracted = textureCube(uEnv, refract(i, n, 1.0 / uIor)).rgb;
    vec3 col = mix(refracted * 0.3, reflected, fresnel);
    gl_FragColor = vec4(col, clamp(uOpacity + fresnel, 0.0, 1.0));
}
