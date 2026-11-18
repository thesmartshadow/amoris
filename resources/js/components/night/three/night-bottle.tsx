// The AMORIS house bottle for the night film (DESIGN §1b, §6): clear glass body
// (drei transmission on HIGH, an environment-refraction shader on MID). The ombré is
// a coating, rigid in bottle space; the perfume is a separate, nearly clear mesh whose
// meniscus wobbles when the bottle moves. Units are body widths,
// the origin is the centre of the base.
import { MeshTransmissionMaterial } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
    AdditiveBlending,
    BoxGeometry,
    CatmullRomCurve3,
    CylinderGeometry,
    DoubleSide,
    MeshStandardMaterial,
    PlaneGeometry,
    Quaternion,
    ShaderMaterial,
    TubeGeometry,
    Vector2,
    Vector3,
} from 'three';
import type { CanvasTexture, CubeTexture, Group, Mesh, Texture } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BOTTLE } from '@/components/signature/three/bottle';
import {
    capMaterial,
    ombreStops,
    printMaterial,
    tokenColor,
} from '@/components/signature/three/materials';
import type { BottleGender } from '@/components/signature/three/materials';
import glassMidFrag from '../shaders/glass-mid.frag.glsl?raw';
import glassMidVert from '../shaders/glass-mid.vert.glsl?raw';
import baseFrag from '../shaders/glass-base.frag.glsl?raw';
import baseVert from '../shaders/glass-base.vert.glsl?raw';
import cavityVert from '../shaders/cavity.vert.glsl?raw';
import coatingFrag from '../shaders/coating.frag.glsl?raw';
import perfumeFrag from '../shaders/perfume.frag.glsl?raw';
import type { NightTier } from '../store';

/** Where the scene wants this bottle; the bottle damps toward it every frame. */
export type BottlePose = {
    x: number;
    y: number;
    z: number;
    rotX: number;
    rotY: number;
    /** 1 = ombré, 0 = clear glass (S3) */
    tint: number;
    /** S3 drain front, 0..1.1 */
    drain: number;
    /** follow exactly (film-driven shots), no damping */
    immediate?: boolean;
};

export function restPose(x: number, rotY: number): BottlePose {
    return { x, y: 0, z: 0, rotX: 0, rotY, tint: 1, drain: 0 };
}

const CAVITY = {
    w: BOTTLE.w - 2 * BOTTLE.wall,
    h: BOTTLE.h - BOTTLE.base - 0.1,
    d: BOTTLE.d - 0.16,
};
const LIQUID_Y = BOTTLE.base + CAVITY.h / 2;
/** 6° of meniscus tilt at most */
const MAX_TILT = Math.tan((6 * Math.PI) / 180);

/**
 * P08 (host trace: each bottle's mount was a ~47 ms task at 4× CPU, almost all geometry): the
 * glass geometry is the same for both bottles (only the materials differ), so it is built once,
 * piece by piece in start-up slots of its own (`prepareBottlePiece`, before the bottles' stage),
 * and shared. Kept for the page's life: a new canvas re-uploads it; the GPU copies go with the
 * renderer.
 */
const PIECES = {
    body: () =>
        new RoundedBoxGeometry(BOTTLE.w, BOTTLE.h, BOTTLE.d, 6, BOTTLE.radius),
    cavity: () => new RoundedBoxGeometry(CAVITY.w, CAVITY.h, CAVITY.d, 4, 0.06),
    perfume: () =>
        new RoundedBoxGeometry(
            CAVITY.w - 0.012,
            CAVITY.h - 0.012,
            CAVITY.d - 0.012,
            4,
            0.055,
        ),
    tube: () =>
        new TubeGeometry(
            new CatmullRomCurve3([
                new Vector3(0, BOTTLE.h - 0.02, 0),
                new Vector3(0, BOTTLE.h * 0.72, -0.02),
                new Vector3(0.06, BOTTLE.h * 0.42, -0.06),
                new Vector3(0.22, BOTTLE.base + 0.03, -0.08),
            ]),
            48,
            0.014,
            8,
        ),
    baseGlow: () =>
        new BoxGeometry(BOTTLE.w - 0.06, BOTTLE.base - 0.02, BOTTLE.d - 0.06),
    collar: () =>
        new CylinderGeometry(
            BOTTLE.collar.r,
            BOTTLE.collar.r,
            BOTTLE.collar.h,
            64,
            1,
        ),
    cap: () =>
        new RoundedBoxGeometry(
            BOTTLE.cap.w,
            BOTTLE.cap.h,
            BOTTLE.cap.d,
            3,
            0.012,
        ),
    face: () => new PlaneGeometry(BOTTLE.w - 0.01, BOTTLE.h - 0.01),
};
type Piece = keyof typeof PIECES;
type Pieces = { [K in Piece]: ReturnType<(typeof PIECES)[K]> };
const shared: Partial<Pieces> = {};

function piece<K extends Piece>(name: K): Pieces[K] {
    return (shared[name] ??= PIECES[name]() as Pieces[K]) as Pieces[K];
}

/** the pieces, in the order the start-up builds them */
export const BOTTLE_PIECES = Object.keys(PIECES) as Piece[];

export function prepareBottlePiece(name: Piece): void {
    piece(name);
}

/** Exponential follow: an ease-out with no overshoot (DESIGN §3). */
function damp(current: number, target: number, tau: number, dt: number) {
    return current + (target - current) * (1 - Math.exp(-dt / tau));
}

type Props = {
    gender: BottleGender;
    tier: Exclude<NightTier, 'low'>;
    env: CubeTexture;
    /** the same studio pre-filtered (PMREM) for the standard materials; null = let three do it */
    envUv: Texture | null;
    label: CanvasTexture;
    pose: BottlePose;
    /** the shared transmission buffer (night-scene renders it once per frame for both) */
    buffer: Texture | null;
};

export function NightBottle({
    gender,
    tier,
    env,
    envUv,
    label,
    pose,
    buffer,
}: Props) {
    const lit = envUv ?? env;
    const group = useRef<Group>(null);
    const quat = useMemo(() => new Quaternion(), []);
    const print = useRef<Mesh>(null);
    const state = useRef({
        ...pose,
        tiltX: 0,
        tiltZ: 0,
        vX: 0,
        vZ: 0,
        lastRotY: pose.rotY,
        lastX: pose.x,
        lastVel: 0,
    });

    const parts = useMemo(() => {
        const { h, d } = BOTTLE;
        const stops = ombreStops[gender];
        // P04 (critic r3 §3.4): the men's body read #121f40 against the photo's #051c46 —
        // the glass takes the measured bottle token instead of the packaging navy. P05 (owner):
        // the women's glass is the photo's oxblood, not the packaging wine.
        const body =
            gender === 'men' ? '--bottle-glass-men' : '--bottle-glass-women';
        const deep =
            gender === 'men' ? '--navy-950' : '--bottle-glass-women-deep';
        return {
            body: piece('body'),
            cavity: piece('cavity'),
            // the ombré coating on the cavity walls: rigid, never sloshes
            coatingMat: new ShaderMaterial({
                vertexShader: cavityVert,
                fragmentShader: coatingFrag,
                transparent: true,
                depthWrite: false,
                // the coating shares the cavity's surface with the perfume: no dashed z-fight
                polygonOffset: true,
                polygonOffsetFactor: -1,
                polygonOffsetUnits: -1,
                side: DoubleSide,
                uniforms: {
                    uOffset: { value: new Vector3(0, LIQUID_Y, 0) },
                    uTint: { value: 1 },
                    uDrain: { value: 0 },
                    uTop: { value: tokenColor(deep) },
                    uMid: { value: tokenColor(body) },
                    uStops: {
                        value: new Vector3(stops.start, stops.mid, stops.end),
                    },
                    uBodyH: { value: h },
                },
            }),
            perfume: piece('perfume'),
            // the perfume itself: nearly clear, 0.9 full, only its meniscus moves
            perfumeMat: new ShaderMaterial({
                vertexShader: cavityVert,
                fragmentShader: perfumeFrag,
                transparent: true,
                depthWrite: false,
                side: DoubleSide,
                uniforms: {
                    uOffset: { value: new Vector3(0, LIQUID_Y, 0) },
                    uUp: { value: new Vector3(0, 1, 0) },
                    uCentre: { value: new Vector3(0, LIQUID_Y, 0) },
                    uHalf: {
                        value: new Vector3(
                            CAVITY.w / 2,
                            CAVITY.h / 2,
                            CAVITY.d / 2,
                        ),
                    },
                    uFill: { value: 0.8 },
                    uEnv: { value: env },
                    uTilt: { value: new Vector2(0, 0) },
                    uBody: { value: tokenColor(body) },
                    uSurface: {
                        value: tokenColor('--ivory-50').multiplyScalar(0.7),
                    },
                },
            }),
            midGlass: new ShaderMaterial({
                vertexShader: glassMidVert,
                fragmentShader: glassMidFrag,
                transparent: true,
                // round 4: the body writes depth (drawn after the inner parts, renderOrder 1),
                // so the pour's objects pass can let the bottle emerge above the cover on MID
                depthWrite: true,
                uniforms: {
                    uEnv: { value: env },
                    uIor: { value: 1.5 },
                    uOpacity: { value: 0.06 },
                },
            }),
            // the thick clear base (owner, P01d close: it read opaque): an additive light
            // inside the base (the studio refracted through it, a fresnel rim on its faces),
            // so it reads as thick clear glass on both tiers
            baseGlow: piece('baseGlow'),
            baseMat: new ShaderMaterial({
                vertexShader: baseVert,
                fragmentShader: baseFrag,
                transparent: true,
                depthWrite: false,
                blending: AdditiveBlending,
                uniforms: {
                    uEnv: { value: env },
                },
            }),
            tube: piece('tube'),
            tubeMat: new MeshStandardMaterial({
                color: tokenColor('--ivory-100'),
                roughness: 0.12,
                metalness: 0,
                transparent: true,
                opacity: 0.55,
                envMap: lit,
            }),
            collar: piece('collar'),
            // P04 (critic r3 §3.4): the collar read at about half the photo's brightness —
            // more of the studio in the metal plus a faint warm self-light
            collarMat: new MeshStandardMaterial({
                color: tokenColor('--bottle-gold'),
                metalness: 1,
                roughness: 0.14,
                envMap: lit,
                envMapIntensity: 3.6,
                emissive: tokenColor('--bottle-gold'),
                emissiveIntensity: 0.14,
            }),
            cap: piece('cap'),
            // the night studio is brighter than P01c's: less emitted grain, so wood stays charcoal
            capMat: Object.assign(capMaterial(gender), {
                envMap: lit,
                envMapIntensity: gender === 'men' ? 0.35 : 0.5,
                emissiveIntensity: gender === 'men' ? 0.08 : 0.2,
                // men: the grain read as white static; a darker albedo keeps it charcoal wood
                ...(gender === 'men' ? { color: tokenColor('--ink-600') } : {}),
            }),
            face: piece('face'),
            print: Object.assign(printMaterial(gender, label), {
                envMap: lit,
            }),
            depth: d,
        };
    }, [gender, env, lit, label]);

    useEffect(
        () => () => {
            // the geometry is shared and kept (PIECES); the materials are this bottle's
            parts.coatingMat.dispose();
            parts.perfumeMat.dispose();
            parts.midGlass.dispose();
            parts.baseMat.dispose();
            parts.tubeMat.dispose();
            parts.collarMat.dispose();
            parts.capMat.map?.dispose();
            parts.capMat.dispose();
            parts.print.dispose();
        },
        [parts],
    );

    useFrame(({ invalidate }, rawDt) => {
        const g = group.current;
        if (!g) {
            return;
        }
        const dt = Math.min(rawDt, 1 / 30);
        const s = state.current;
        const lastRotX = s.rotX;
        if (pose.immediate) {
            s.x = pose.x;
            s.y = pose.y;
            s.z = pose.z;
            s.rotX = pose.rotX;
            s.rotY = pose.rotY;
        }
        s.x = damp(s.x, pose.x, 0.22, dt);
        s.y = damp(s.y, pose.y, 0.22, dt);
        s.z = damp(s.z, pose.z, 0.2, dt);
        s.rotX = damp(s.rotX, pose.rotX, 0.22, dt);
        s.rotY = damp(s.rotY, pose.rotY, 0.18, dt);
        s.tint = damp(s.tint, pose.tint, 0.3, dt);
        s.drain = damp(s.drain, pose.drain, 0.3, dt);

        // the meniscus lags behind the glass: a damped oscillator driven by the turn and
        // by sideways acceleration (ω 9, ζ 0.6: overshoot under 10 %, at rest in ~0.75 s)
        const angVel = (s.rotY - s.lastRotY) / Math.max(dt, 1e-4);
        const vel = (s.x - s.lastX) / Math.max(dt, 1e-4);
        const accel = (vel - s.lastVel) / Math.max(dt, 1e-4);
        s.lastRotY = s.rotY;
        s.lastX = s.x;
        s.lastVel = vel;
        const omega = 9;
        const zeta = 0.6;
        const driveX = -accel * 0.004 - angVel * 0.02;
        const tipVel = (s.rotX - lastRotX) / Math.max(dt, 1e-4);
        const driveZ = angVel * 0.012 + tipVel * 0.03;
        s.vX +=
            (-omega * omega * s.tiltX -
                2 * zeta * omega * s.vX +
                driveX * omega * omega) *
            dt;
        s.vZ +=
            (-omega * omega * s.tiltZ -
                2 * zeta * omega * s.vZ +
                driveZ * omega * omega) *
            dt;
        s.tiltX = Math.max(-MAX_TILT, Math.min(MAX_TILT, s.tiltX + s.vX * dt));
        s.tiltZ = Math.max(-MAX_TILT, Math.min(MAX_TILT, s.tiltZ + s.vZ * dt));

        g.position.set(s.x, s.y, s.z);
        g.rotation.set(s.rotX, s.rotY, 0);
        parts.perfumeMat.uniforms.uTilt.value.set(s.tiltX, s.tiltZ);
        // gravity in bottle space: the perfume lies flat when the bottle lies in its cradle
        g.updateWorldMatrix(true, false);
        g.getWorldQuaternion(quat).invert();
        parts.perfumeMat.uniforms.uUp.value.set(0, 1, 0).applyQuaternion(quat);
        parts.coatingMat.uniforms.uTint.value = s.tint;
        parts.coatingMat.uniforms.uDrain.value = s.drain;

        const moving =
            Math.abs(s.x - pose.x) +
                Math.abs(s.y - pose.y) +
                Math.abs(s.z - pose.z) +
                Math.abs(s.rotX - pose.rotX) +
                Math.abs(s.rotY - pose.rotY) +
                Math.abs(s.tint - pose.tint) +
                Math.abs(s.drain - pose.drain) +
                Math.abs(s.vX) +
                Math.abs(s.vZ) +
                Math.abs(s.tiltX) +
                Math.abs(s.tiltZ) >
            2e-4;
        if (moving) {
            invalidate();
        }
    });

    const { h, d, collar, cap } = BOTTLE;

    return (
        <group ref={group} name={`night-bottle-${gender}`}>
            {/* inside first, so the transmission pass sees the perfume, coating and tube */}
            <mesh
                geometry={parts.perfume}
                material={parts.perfumeMat}
                position={[0, LIQUID_Y, 0]}
            />
            <mesh
                geometry={parts.cavity}
                material={parts.coatingMat}
                position={[0, LIQUID_Y, 0]}
            />
            <mesh geometry={parts.tube} material={parts.tubeMat} />
            <mesh
                geometry={parts.baseGlow}
                material={parts.baseMat}
                position={[0, BOTTLE.base / 2, 0]}
            />
            <mesh
                name="night-glass"
                geometry={parts.body}
                position={[0, h / 2, 0]}
                renderOrder={1}
                material={tier === 'mid' ? parts.midGlass : undefined}
            >
                {tier === 'high' && (
                    <MeshTransmissionMaterial
                        samples={10}
                        resolution={1024}
                        buffer={buffer ?? undefined}
                        thickness={0.35}
                        roughness={0.06}
                        ior={1.5}
                        chromaticAberration={0.03}
                        anisotropicBlur={0.1}
                        distortion={0.08}
                        distortionScale={0.3}
                        temporalDistortion={0}
                        clearcoat={0.1}
                        envMap={lit}
                        envMapIntensity={0.7}
                    />
                )}
            </mesh>
            <mesh
                ref={print}
                name="night-print"
                geometry={parts.face}
                material={parts.print}
                position={[0, h / 2, d / 2 + 0.002]}
                renderOrder={2}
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
}
