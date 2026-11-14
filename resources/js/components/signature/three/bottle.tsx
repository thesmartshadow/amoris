// The AMORIS house bottle, procedural (DESIGN §1b): units are body widths, the
// origin is the centre of the base. Rectangular flacon in ombré glass, thick clear
// base, inner cavity, dip tube, gold collar, square cap, printed front.
import { forwardRef, useEffect, useMemo } from 'react';
import {
    AdditiveBlending,
    BufferGeometry,
    CatmullRomCurve3,
    Color,
    CylinderGeometry,
    BackSide,
    LineBasicMaterial,
    MeshPhysicalMaterial,
    MeshStandardMaterial,
    PlaneGeometry,
    ShaderMaterial,
    TubeGeometry,
    Vector3,
} from 'three';
import type { CanvasTexture, Group } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
    capMaterial,
    collarMaterial,
    glassMaterial,
    ombreTexture,
    printMaterial,
    tokenColor,
} from './materials';
import type { BottleGender, GlassTier } from './materials';

export const BOTTLE = {
    w: 1,
    h: 2,
    d: 0.45,
    radius: 0.03, // measured 0.02 ± 0.01: the upper value lets the edges catch the strip lights
    wall: 0.15,
    base: 0.42, // 0.21 H
    collar: { r: 0.215, h: 0.18 },
    cap: { w: 0.89, h: 0.44, d: 0.56 },
    /** cap top: the bottle's full height */
    total: 2.62,
} as const;

function roundedRect(
    w: number,
    h: number,
    r: number,
    z: number,
    y0: number,
): Vector3[] {
    const pts: Vector3[] = [];
    const corners: [number, number, number][] = [
        [w / 2 - r, y0 + h - r, 0],
        [-w / 2 + r, y0 + h - r, Math.PI / 2],
        [-w / 2 + r, y0 + r, Math.PI],
        [w / 2 - r, y0 + r, (3 * Math.PI) / 2],
    ];
    for (const [cx, cy, start] of corners) {
        for (let i = 0; i <= 6; i++) {
            const a = start + (i / 6) * (Math.PI / 2);
            pts.push(
                new Vector3(cx + r * Math.cos(a), cy + r * Math.sin(a), z),
            );
        }
    }
    pts.push(pts[0].clone());

    return pts;
}

/** Thin vertical glints on the front edges: thick glass bends the strip lights into bright lines. */
function glintMaterial(): ShaderMaterial {
    return new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: { uColor: { value: tokenColor('--ivory-50') } },
        vertexShader: /* glsl */ `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: /* glsl */ `
            uniform vec3 uColor;
            varying vec2 vUv;
            void main() {
                float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
                float along = smoothstep(0.0, 0.12, vUv.y) * (0.55 + 0.45 * vUv.y);
                float a = across * across * along * 0.5;
                gl_FragColor = vec4(uColor * a, a);
            }
        `,
    });
}

/**
 * Thick glass across the face: the side walls (0.15 W each) read darker, the cavity's
 * inner edges catch a thin highlight and one soft refraction streak runs down the body —
 * the photos vary ~20 levels across a row where flat paint varies 1–2 (critic r2).
 */
function thicknessMaterial(): ShaderMaterial {
    return new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uLight: { value: tokenColor('--ivory-50') } },
        vertexShader: /* glsl */ `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: /* glsl */ `
            uniform vec3 uLight;
            varying vec2 vUv;
            void main() {
                float x = vUv.x;
                float y = vUv.y;
                // fades in with the tint: over clear glass the walls stay almost invisible
                float body = smoothstep(0.24, 0.5, y) * step(y, 0.96);
                float rim = smoothstep(0.2, 0.3, y) * step(y, 0.96);
                float wall = 1.0 - smoothstep(0.1, 0.17, x) * (1.0 - smoothstep(0.83, 0.9, x));
                float edge = exp(-pow((x - 0.15) * 90.0, 2.0)) + exp(-pow((x - 0.85) * 90.0, 2.0));
                float streak = exp(-pow((x - 0.27) * 14.0, 2.0)) * smoothstep(0.25, 0.6, y);
                float dark = wall * 0.22 * body;
                float light = edge * 0.35 * rim + streak * 0.12 * body;
                vec3 col = mix(vec3(0.0), uLight, light / max(light + dark, 0.0001));
                gl_FragColor = vec4(col, clamp(dark + light, 0.0, 0.6));
            }
        `,
    });
}

/** One diagonal light band at the pinstripe angle (27°), driven by uniforms.uSweep (−0.4 → 1.4). */
export function sweepMaterial({
    position = -1,
    width = 0.09,
    strength = 0.55,
} = {}): ShaderMaterial {
    return new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: {
            uSweep: { value: position },
            uWidth: { value: width },
            uStrength: { value: strength },
            uColor: { value: tokenColor('--ivory-50') },
        },
        vertexShader: /* glsl */ `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: /* glsl */ `
            uniform float uSweep;
            uniform float uWidth;
            uniform float uStrength;
            uniform vec3 uColor;
            varying vec2 vUv;
            void main() {
                // face is 1 x 2: rise of 27 degrees in face space
                float s = vUv.x * 0.891 + vUv.y * 2.0 * 0.454;
                float band = 1.0 - smoothstep(0.0, uWidth, abs(s - uSweep * 1.8 + 0.2));
                gl_FragColor = vec4(uColor * band * uStrength, band);
            }
        `,
    });
}

type Props = {
    gender: BottleGender;
    tier: GlassTier;
    label: CanvasTexture;
    sweep: ShaderMaterial;
};

export const Bottle = forwardRef<Group, Props>(function Bottle(
    { gender, tier, label, sweep },
    ref,
) {
    const parts = useMemo(() => {
        const { w, h, d, radius, wall, base, collar, cap } = BOTTLE;
        const ombre = ombreTexture(gender);
        const emission = ombreTexture(gender, 'emit');
        const cavityW = w - 2 * wall;
        const cavityH = h - base - 0.1;
        const cavityD = d - 0.16;
        const lineColor = tokenColor('--ivory-50').multiplyScalar(0.9);
        const cavityLines = [
            roundedRect(cavityW, cavityH, 0.09, cavityD / 2, base),
            roundedRect(cavityW, cavityH, 0.09, -cavityD / 2, base),
        ].map((pts) => new BufferGeometry().setFromPoints(pts));
        const floorEdge = new BufferGeometry().setFromPoints(
            roundedRect(
                w - 0.04,
                0.001,
                0.0005,
                d / 2 - 0.02,
                base - 0.02,
            ).slice(0, 8),
        );
        const tube = new TubeGeometry(
            new CatmullRomCurve3([
                new Vector3(0, h - 0.02, 0),
                new Vector3(0, h * 0.72, -0.02),
                new Vector3(0.06, h * 0.42, -0.06),
                new Vector3(0.22, base + 0.03, -0.08),
            ]),
            48,
            0.014,
            8,
        );

        return {
            body: new RoundedBoxGeometry(w, h, d, 5, radius),
            // thick glass: the cavity's inner surface and the solid base catch their own reflections
            cavity: new RoundedBoxGeometry(cavityW, cavityH, cavityD, 4, 0.06),
            baseBlock: new RoundedBoxGeometry(
                w - 0.03,
                base - 0.03,
                d - 0.03,
                3,
                0.02,
            ),
            innerGlass: new MeshPhysicalMaterial({
                color: new Color(0, 0, 0),
                emissive: tokenColor('--ivory-50'),
                emissiveIntensity: 0.35,
                transparent: true,
                opacity: tier === 'high' ? 0 : 0.04, // the base read milky at 0.08
                roughness: 0.02,
                metalness: 0,
                envMapIntensity: 1.6,
                depthWrite: false,
                side: BackSide,
            }),
            glass: glassMaterial(gender, tier, ombre, emission),
            ombre,
            emission,
            cavityLines,
            floorEdge,
            line: new LineBasicMaterial({
                color: lineColor,
                transparent: tier === 'low',
                opacity: 0.7,
            }),
            tube,
            tubeMat: new MeshStandardMaterial({
                color: tokenColor('--ivory-100'),
                roughness: 0.15,
                metalness: 0,
                transparent: tier === 'low',
                opacity: 0.6,
            }),
            collar: new CylinderGeometry(collar.r, collar.r, collar.h, 48, 1),
            collarMat: collarMaterial(),
            cap: new RoundedBoxGeometry(cap.w, cap.h, cap.d, 3, 0.012),
            capMat: capMaterial(gender),
            face: new PlaneGeometry(w - 0.01, h - 0.01),
            glint: new PlaneGeometry(0.035, h - 0.04),
            glintMat: glintMaterial(),
            thickness: thicknessMaterial(),
            print: printMaterial(gender, label),
        };
    }, [gender, tier, label]);

    useEffect(
        () => () => {
            parts.body.dispose();
            parts.cavity.dispose();
            parts.baseBlock.dispose();
            parts.innerGlass.dispose();
            parts.glass.dispose();
            parts.ombre.dispose();
            parts.emission.dispose();
            parts.cavityLines.forEach((g) => g.dispose());
            parts.floorEdge.dispose();
            parts.line.dispose();
            parts.tube.dispose();
            parts.tubeMat.dispose();
            parts.collar.dispose();
            parts.collarMat.dispose();
            parts.cap.dispose();
            parts.capMat.map?.dispose();
            parts.capMat.dispose();
            parts.face.dispose();
            parts.glint.dispose();
            parts.glintMat.dispose();
            parts.thickness.dispose();
            parts.print.dispose();
        },
        [parts],
    );

    const { h, d, collar, cap } = BOTTLE;

    return (
        <group ref={ref}>
            {/* inner structure first: opaque, so the transmission pass can see it */}
            {parts.cavityLines.map((g, i) => (
                <lineLoop key={i} geometry={g} material={parts.line} />
            ))}
            <threeLine geometry={parts.floorEdge} material={parts.line} />
            <mesh geometry={parts.tube} material={parts.tubeMat} />
            {tier === 'low' && (
                <>
                    <mesh
                        geometry={parts.cavity}
                        material={parts.innerGlass}
                        position={[
                            0,
                            BOTTLE.base + (BOTTLE.h - BOTTLE.base - 0.1) / 2,
                            0,
                        ]}
                    />
                    <mesh
                        geometry={parts.baseBlock}
                        material={parts.innerGlass}
                        position={[0, BOTTLE.base / 2, 0]}
                    />
                </>
            )}
            <mesh
                geometry={parts.body}
                material={parts.glass}
                position={[0, h / 2, 0]}
                renderOrder={1}
            />
            <mesh
                geometry={parts.face}
                material={parts.print}
                position={[0, h / 2, d / 2 + 0.002]}
                renderOrder={2}
            />
            <mesh
                geometry={parts.face}
                material={parts.thickness}
                position={[0, h / 2, d / 2 + 0.0015]}
                renderOrder={2}
            />
            {[-1, 1].map((side) => (
                <mesh
                    key={side}
                    geometry={parts.glint}
                    material={parts.glintMat}
                    position={[
                        side * (BOTTLE.w / 2 - 0.022),
                        h / 2,
                        d / 2 + 0.004,
                    ]}
                    renderOrder={3}
                />
            ))}
            <mesh
                geometry={parts.face}
                material={sweep}
                position={[0, h / 2, d / 2 + 0.004]}
                renderOrder={3}
            />
            <mesh
                geometry={parts.collar}
                material={parts.collarMat}
                position={[0, h + collar.h / 2, 0]}
            />
            <mesh
                geometry={parts.cap}
                material={parts.capMat}
                position={[0, h + collar.h + cap.h / 2, 0]}
            />
        </group>
    );
});
