// The AMORIS box for the S1 unboxing (STORYBOARD v2): recessed so its rim is the
// floor, lid = navy flap | ink spine | wine flap (13 : 3 : 13), pinstripe as a
// normal/roughness map, foil-stamped monogram, flaps hinged on the spine edges,
// ivory lining, cradle inserts that lift the lying bottles to the rim.
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
    AdditiveBlending,
    BackSide,
    BoxGeometry,
    BufferGeometry,
    DataTexture,
    LinearFilter,
    LinearMipmapLinearFilter,
    DoubleSide,
    LineBasicMaterial,
    MeshStandardMaterial,
    NoColorSpace,
    RepeatWrapping,
    RGBAFormat,
    ShaderMaterial,
    ShapeGeometry,
    Vector2,
    Vector3,
} from 'three';
import type { Group, Mesh, RectAreaLight } from 'three';
import { setVisibleKeepLights } from './visibility';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { monogram } from '@/components/brand/logo-paths';
import { tokenColor } from '@/components/signature/three/materials';
import shaftFrag from '../shaders/shaft.frag.glsl?raw';
import shaftVert from '../shaders/shaft.vert.glsl?raw';
import { filmAt } from '../film';
import type { NightStore } from '../store';

/** Packaging 65 · 15 · 65 × 110 mm → 13 : 3 : 13 × 22, in bottle widths. */
export const BOX = {
    flap: 1.9,
    spine: 0.44,
    depth: 3.22,
    height: 1.0,
    z: -1.2,
    /** centre of each compartment, from the spine */
    cell: 0.22 + 0.95,
} as const;
export const BOX_WIDTH = 2 * BOX.flap + BOX.spine;

/**
 * The pinstripe as a surface: grooves rising at 27° (an integer frequency, so the
 * tile repeats seamlessly), period ≈ 15 px of 512; normal in RGB, roughness in G.
 */
let pinstripes: { normal: DataTexture; rough: DataTexture } | null = null;

/** P04 (phone startup): built in an idle job of its own before the box mounts, then reused */
export function preparePinstripeMaps(): void {
    pinstripes ??= buildPinstripeMaps();
}

export function pinstripeMaps(): { normal: DataTexture; rough: DataTexture } {
    const maps = pinstripes ?? buildPinstripeMaps();
    // the box owns (and disposes) the pair it took: the next mount builds a fresh one
    pinstripes = null;

    return maps;
}

function buildPinstripeMaps(): { normal: DataTexture; rough: DataTexture } {
    const n = 512;
    const normal = new Uint8Array(n * n * 4);
    const rough = new Uint8Array(n * n * 4);
    const fx = -16;
    const fy = 31; // atan(16 / 31) ≈ 27.3°
    // P04 (phone startup): the stripe depends only on (fx·x + fy·y) mod n — one table of n
    // texels instead of sin / cos / hypot for each of the 262 144 pixels (same values)
    const g = Math.hypot(fx, fy);
    const lut = new Uint8Array(n * 8);
    for (let k = 0; k < n; k++) {
        const phase = (2 * Math.PI * k) / n;
        const slope = -Math.sin(phase) * 0.6;
        const len = Math.hypot(slope, 1);
        const r = (0.62 + 0.14 * Math.cos(phase)) * 255;
        const o = k * 8;
        lut[o] = (((slope * fx) / g / len) * 0.5 + 0.5) * 255;
        lut[o + 1] = (((slope * fy) / g / len) * 0.5 + 0.5) * 255;
        lut[o + 2] = ((1 / len) * 0.5 + 0.5) * 255;
        lut[o + 3] = 255;
        lut[o + 4] = lut[o + 5] = lut[o + 6] = r;
        lut[o + 7] = 255;
    }
    for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
            const k = (((fx * x + fy * y) % n) + n) % n;
            const o = k * 8;
            const i = (y * n + x) * 4;
            normal[i] = lut[o];
            normal[i + 1] = lut[o + 1];
            normal[i + 2] = lut[o + 2];
            normal[i + 3] = 255;
            rough[i] = lut[o + 4];
            rough[i + 1] = lut[o + 5];
            rough[i + 2] = lut[o + 6];
            rough[i + 3] = 255;
        }
    }
    const make = (data: Uint8Array) => {
        const tex = new DataTexture(data, n, n, RGBAFormat);
        tex.wrapS = tex.wrapT = RepeatWrapping;
        tex.repeat.set(1.75, (1.75 * BOX.depth) / BOX.flap);
        tex.colorSpace = NoColorSpace;
        tex.generateMipmaps = true;
        // DataTexture defaults to nearest filtering: without mipmaps the stripe aliased into moiré
        tex.minFilter = LinearMipmapLinearFilter;
        tex.magFilter = LinearFilter;
        // the 15 px stripe shimmered into moiré at grazing angles
        tex.anisotropy = 16;
        tex.needsUpdate = true;

        return tex;
    };

    return { normal: make(normal), rough: make(rough) };
}

function stampGeometry(width: number): ShapeGeometry {
    const [w, h] = monogram.viewBox.split(' ').slice(2).map(Number);
    const data = new SVGLoader().parse(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${monogram.viewBox}"><path d="${monogram.d}"/></svg>`,
    );
    const shapes = data.paths.flatMap((p) => SVGLoader.createShapes(p));
    const geo = new ShapeGeometry(shapes, 6);
    // y is flipped below, which reverses the winding: flip the index back so it faces up
    const s = width / w;
    // SVG y runs down: flip, centre, then lay flat with the apex toward the back (−z)
    geo.translate(-w / 2, -h / 2, 0);
    geo.scale(s, -s, s);
    geo.rotateX(-Math.PI / 2);
    const index = geo.getIndex();
    if (index) {
        for (let i = 0; i < index.count; i += 3) {
            const a = index.getX(i + 1);
            index.setX(i + 1, index.getX(i + 2));
            index.setX(i + 2, a);
        }
    }
    geo.computeVertexNormals();

    return geo;
}

function rectOutline(w: number, d: number): BufferGeometry {
    return new BufferGeometry().setFromPoints([
        new Vector3(-w / 2, 0, -d / 2),
        new Vector3(w / 2, 0, -d / 2),
        new Vector3(w / 2, 0, d / 2),
        new Vector3(-w / 2, 0, d / 2),
        new Vector3(-w / 2, 0, -d / 2),
    ]);
}

export function AmorisBox({ store }: { store: NightStore }) {
    const invalidate = useThree((s) => s.invalidate);
    const menSide = store.rtl ? 1 : -1;
    const flapMen = useRef<Group>(null);
    const flapWomen = useRef<Group>(null);
    const cradleMen = useRef<Mesh>(null);
    const cradleWomen = useRef<Mesh>(null);
    const lightMen = useRef<RectAreaLight>(null);
    const lightWomen = useRef<RectAreaLight>(null);
    const root = useRef<Group>(null);

    const parts = useMemo(() => {
        const maps = pinstripeMaps();
        const field = (token: string) =>
            new MeshStandardMaterial({
                color: tokenColor(token),
                normalMap: maps.normal,
                normalScale: new Vector2(0.22, 0.22),
                roughness: 1,
                roughnessMap: maps.rough,
                metalness: 0,
                transparent: true,
            });
        const lining = new MeshStandardMaterial({
            color: tokenColor('--ivory-100'),
            roughness: 0.9,
            metalness: 0,
            transparent: true,
        });
        const foil = new MeshStandardMaterial({
            color: tokenColor('--foil-500'),
            metalness: 1,
            roughness: 0.22,
            transparent: true,
        });
        const shaft = new ShaderMaterial({
            vertexShader: shaftVert,
            fragmentShader: shaftFrag,
            transparent: true,
            depthWrite: false,
            blending: AdditiveBlending,
            side: DoubleSide,
            uniforms: {
                uColor: { value: tokenColor('--foil-300') },
                uStrength: { value: 0 },
                uHeight: { value: 2.4 },
            },
        });

        return {
            maps,
            flap: new BoxGeometry(BOX.flap, 0.02, BOX.depth),
            // per face: +x, −x, +y (printed field), −y (lining), +z (front edge, foil), −z
            menFlap: [
                lining,
                lining,
                field('--navy-900'),
                lining,
                foil,
                lining,
            ],
            womenFlap: [
                lining,
                lining,
                field('--wine-900'),
                lining,
                foil,
                lining,
            ],
            spineGeo: new BoxGeometry(BOX.spine, 0.02, BOX.depth),
            spine: field('--ink-900'),
            fold: new BoxGeometry(0.012, 0.022, BOX.depth),
            interior: new BoxGeometry(BOX_WIDTH, BOX.height, BOX.depth),
            interiorMat: new MeshStandardMaterial({
                color: tokenColor('--ivory-100'),
                roughness: 0.9,
                side: BackSide,
            }),
            divider: new BoxGeometry(BOX.spine, BOX.height, BOX.depth),
            // the cradles fill their compartments: at the rim they close the opening flush
            cradle: new BoxGeometry(BOX.flap, 0.02, BOX.depth),
            cradleMat: new MeshStandardMaterial({
                color: tokenColor('--ink-900'),
                roughness: 0.6,
                metalness: 0,
            }),
            stamp: stampGeometry(0.3),
            foil,
            lining,
            slot: rectOutline(0.24, 0.07),
            slotMat: new LineBasicMaterial({ color: tokenColor('--foil-500') }),
            shaftGeo: new BoxGeometry(BOX.flap - 0.1, 2.4, BOX.depth - 0.1),
            shaftMen: shaft,
            shaftWomen: shaft.clone(),
        };
    }, []);

    useEffect(
        () => () => {
            parts.maps.normal.dispose();
            parts.maps.rough.dispose();
            parts.flap.dispose();
            parts.spineGeo.dispose();
            parts.fold.dispose();
            parts.interior.dispose();
            parts.divider.dispose();
            parts.cradle.dispose();
            parts.stamp.dispose();
            parts.slot.dispose();
            parts.shaftGeo.dispose();
            for (const m of [
                ...parts.menFlap,
                ...parts.womenFlap,
                parts.spine,
                parts.interiorMat,
                parts.cradleMat,
                parts.slotMat,
                parts.shaftMen,
                parts.shaftWomen,
            ]) {
                m.dispose();
            }
        },
        [parts],
    );

    useFrame(() => {
        const filming = store.phase === 'preload' || store.phase === 'unbox';
        const f = filmAt(filming ? store.film : 99);
        // after the film the box stays: its cradles close the opening flush with the floor
        const visible = store.phase !== 'collection';
        if (root.current) {
            // never toggles the lid's lights: that would recompile every lit program
            setVisibleKeepLights(root.current, visible);
        }
        if (!visible) {
            return;
        }
        flapMen.current?.rotation.set(0, 0, menSide * f.flapMen);
        flapWomen.current?.rotation.set(0, 0, -menSide * f.flapWomen);
        const cradleY = -0.62 + 0.609 * f.cradle;
        cradleMen.current?.position.setY(cradleY);
        cradleWomen.current?.position.setY(cradleY);
        if (lightMen.current) {
            lightMen.current.intensity = 3 * f.spillMen;
        }
        if (lightWomen.current) {
            lightWomen.current.intensity = 3 * f.spillWomen;
        }
        parts.shaftMen.uniforms.uStrength.value = 0.35 * f.shafts;
        parts.shaftWomen.uniforms.uStrength.value = 0.35 * f.shafts;
        // the flaps hand over to the seam's foil lines
        for (const m of [...parts.menFlap, ...parts.womenFlap]) {
            m.opacity = f.flaps;
        }
        if (flapMen.current && flapWomen.current) {
            flapMen.current.visible = flapWomen.current.visible = f.flaps > 0;
        }
        if (filming) {
            invalidate();
        }
    });

    const cradle = (side: number, ref: React.Ref<Mesh>) => (
        <mesh
            ref={ref}
            geometry={parts.cradle}
            material={parts.cradleMat}
            position={[side * BOX.cell, -0.62, BOX.z]}
        />
    );

    return (
        <group ref={root}>
            <mesh
                geometry={parts.interior}
                material={parts.interiorMat}
                position={[0, -BOX.height / 2, BOX.z]}
            />
            <mesh
                geometry={parts.divider}
                material={parts.lining}
                position={[0, -BOX.height / 2 - 0.01, BOX.z]}
            />
            <mesh
                geometry={parts.spineGeo}
                material={parts.spine}
                position={[0, -0.01, BOX.z]}
            />
            {[-1, 1].map((s) => (
                <mesh
                    key={s}
                    geometry={parts.fold}
                    material={parts.foil}
                    position={[(s * BOX.spine) / 2, -0.009, BOX.z]}
                />
            ))}
            {[-1, 1].map((s) => (
                <lineLoop
                    key={s}
                    geometry={parts.slot}
                    material={parts.slotMat}
                    position={[0, 0.002, BOX.z + s * (BOX.depth / 2 - 0.22)]}
                />
            ))}
            <mesh
                geometry={parts.stamp}
                material={parts.foil}
                position={[0, 0.0025, BOX.z]}
            />
            {/* flaps hinge on the spine edges */}
            <group
                ref={flapMen}
                position={[(menSide * BOX.spine) / 2, 0, BOX.z]}
            >
                <mesh
                    geometry={parts.flap}
                    material={parts.menFlap}
                    position={[(menSide * BOX.flap) / 2, -0.01, 0]}
                />
            </group>
            <group
                ref={flapWomen}
                position={[(-menSide * BOX.spine) / 2, 0, BOX.z]}
            >
                <mesh
                    geometry={parts.flap}
                    material={parts.womenFlap}
                    position={[(-menSide * BOX.flap) / 2, -0.01, 0]}
                />
            </group>
            {cradle(menSide, cradleMen)}
            {cradle(-menSide, cradleWomen)}
            {/* light reflected off the ivory lining: the source of the spill */}
            <rectAreaLight
                ref={lightMen}
                color={tokenColor('--ivory-100')}
                intensity={0}
                width={BOX.flap - 0.2}
                height={BOX.depth - 0.2}
                position={[menSide * BOX.cell, -0.3, BOX.z]}
                rotation={[-Math.PI / 2, 0, 0]}
            />
            <rectAreaLight
                ref={lightWomen}
                color={tokenColor('--ivory-100')}
                intensity={0}
                width={BOX.flap - 0.2}
                height={BOX.depth - 0.2}
                position={[-menSide * BOX.cell, -0.3, BOX.z]}
                rotation={[-Math.PI / 2, 0, 0]}
            />
            <mesh
                geometry={parts.shaftGeo}
                material={parts.shaftMen}
                position={[menSide * BOX.cell, 1.2, BOX.z]}
            />
            <mesh
                geometry={parts.shaftGeo}
                material={parts.shaftWomen}
                position={[-menSide * BOX.cell, 1.2, BOX.z]}
            />
        </group>
    );
}
