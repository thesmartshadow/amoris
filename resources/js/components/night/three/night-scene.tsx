// The night canvas (STORYBOARD S2 slice): two worlds split by the seam, the two
// AMORIS bottles in their own studios, a reflective floor, the cursor as a light,
// tier-gated post. Client-only, loaded with import() after first paint.
import { MeshReflectorMaterial } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
    Bloom,
    EffectComposer,
    Noise,
    ToneMapping,
    Vignette,
} from '@react-three/postprocessing';
import { BlendFunction, ToneMappingMode } from 'postprocessing';
import { useEffect, useMemo, useRef } from 'react';
import {
    CanvasTexture,
    NoToneMapping,
    PlaneGeometry,
    ShaderMaterial,
    Vector2,
    Vector3,
    Vector4,
} from 'three';
import type { PerspectiveCamera, RectAreaLight } from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { useLabel } from '@/components/signature/three/studio';
import { tokenColor } from '@/components/signature/three/materials';
import type { BottleGender } from '@/components/signature/three/materials';
import fullscreenVert from '../shaders/fullscreen.vert.glsl?raw';
import worldsFrag from '../shaders/worlds.frag.glsl?raw';
import type { NightStore, NightTier } from '../store';
import { NightBottle, restPose } from './night-bottle';
import type { BottlePose } from './night-bottle';
import { useWorldEnvironment } from './world-env';

declare global {
    interface Window {
        __night?: { tier: NightTier; frames: number; ready: boolean };
    }
}

const SEAM = { rest: 0.5, open: 0.12 } as const;
const REST_TURN = (18 * Math.PI) / 180;
const AWAY_TURN = (28 * Math.PI) / 180;

function damp(current: number, target: number, tau: number, dt: number) {
    return current + (target - current) * (1 - Math.exp(-dt / tau));
}

/** Which world sits on the right of the frame: men in Arabic (start side), women in English. */
function rightWorld(rtl: boolean): BottleGender {
    return rtl ? 'men' : 'women';
}

function useWorldsBackdrop(store: NightStore) {
    const material = useMemo(
        () =>
            new ShaderMaterial({
                vertexShader: fullscreenVert,
                fragmentShader: worldsFrag,
                depthTest: false,
                depthWrite: false,
                uniforms: {
                    uResolution: { value: new Vector2(1, 1) },
                    uSeam: { value: SEAM.rest },
                    uBulgeY: { value: 0.5 },
                    uBulgeAmp: { value: 0 },
                    uSpine: { value: 80 },
                    uMenRight: { value: store.rtl ? 1 : 0 },
                    uWorlds: { value: 1 },
                    uHorizon: { value: 0.42 },
                    uNavy950: { value: tokenColor('--navy-950') },
                    uNavy900: { value: tokenColor('--navy-900') },
                    uNavy600: { value: tokenColor('--navy-600') },
                    uWine950: { value: tokenColor('--wine-950') },
                    uWine900: { value: tokenColor('--wine-900') },
                    uFoilShadow: { value: tokenColor('--foil-shadow') },
                    uFoil500: { value: tokenColor('--foil-500') },
                    uInk900: { value: tokenColor('--ink-900') },
                    uNavy600Pool: { value: tokenColor('--navy-600') },
                    uWine600Pool: { value: tokenColor('--wine-600') },
                    uPools: { value: new Vector4(0.7, 0.45, 0.3, 0.45) },
                    uPoolStrength: { value: 0.42 },
                },
            }),
        [store.rtl],
    );
    const geometry = useMemo(() => new PlaneGeometry(2, 2), []);
    useEffect(
        () => () => {
            material.dispose();
            geometry.dispose();
        },
        [material, geometry],
    );

    return { material, geometry };
}

RectAreaLightUniformsLib.init();

/** The floor fades into the backdrop well before its edge, so there is no horizon seam. */
function radialAlpha(): CanvasTexture {
    const el = document.createElement('canvas');
    el.width = el.height = 256;
    const ctx = el.getContext('2d');
    if (ctx) {
        const g = ctx.createRadialGradient(128, 128, 20, 128, 128, 128);
        g.addColorStop(0, 'white');
        g.addColorStop(0.35, 'white');
        g.addColorStop(1, 'black');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 256, 256);
    }

    return new CanvasTexture(el);
}

/** Frames the two bottles for any aspect ratio (desktop: product-shot telephoto; phone: wider lens). */
function CameraRig() {
    const camera = useThree((s) => s.camera) as PerspectiveCamera;
    const size = useThree((s) => s.size);

    useEffect(() => {
        const aspect = size.width / size.height;
        const phone = aspect < 0.8;
        camera.fov = phone ? 32 : 26;
        const t = Math.tan(((camera.fov / 2) * Math.PI) / 180);
        const needH = phone ? 6.3 : 4.05;
        const needW = phone ? 2.92 : 5.2;
        const dist = Math.max(needH / (2 * t), needW / (2 * t * aspect));
        camera.position.set(0, phone ? 1.2 : 1.45, dist);
        camera.lookAt(0, phone ? 1.0 : 1.3, 0);
        camera.updateProjectionMatrix();
    }, [camera, size]);

    return null;
}

function Worlds({
    store,
    tier,
}: {
    store: NightStore;
    tier: Exclude<NightTier, 'low'>;
}) {
    const backdrop = useWorldsBackdrop(store);
    const men = useWorldEnvironment('men');
    const women = useWorldEnvironment('women');
    const label = useLabel();
    const size = useThree((s) => s.size);
    const invalidate = useThree((s) => s.invalidate);
    const light = useRef<RectAreaLight>(null);
    const camera = useThree((s) => s.camera);
    const floorAlpha = useMemo(() => radialAlpha(), []);
    useEffect(() => () => floorAlpha.dispose(), [floorAlpha]);
    const projected = useMemo(() => new Vector3(), []);
    const motion = useRef({
        seam: SEAM.rest as number,
        bulge: 0,
        bulgeY: 0.5,
        lx: 0,
        ly: 1.3,
    });
    const right = rightWorld(store.rtl);
    const poses = useMemo<Record<BottleGender, BottlePose>>(() => {
        const phone = size.width / size.height < 0.8;
        const x = 0.8;

        return {
            men: restPose(
                right === 'men' ? x : -x,
                right === 'men' ? -REST_TURN : REST_TURN,
            ),
            women: restPose(
                right === 'women' ? x : -x,
                right === 'women' ? -REST_TURN : REST_TURN,
            ),
        };
    }, [right, size.width, size.height]);

    useEffect(() => {
        store.wake = invalidate;
        window.__night = { tier, frames: 0, ready: false };

        return () => {
            store.wake = () => {};
        };
    }, [store, invalidate, tier]);

    useFrame((_, rawDt) => {
        const dt = Math.min(rawDt, 1 / 30);
        const m = motion.current;
        const p = store.pointer;
        const u = backdrop.material.uniforms;
        u.uResolution.value.set(size.width, size.height);
        u.uSpine.value = Math.min(112, Math.max(40, size.width * 0.075));

        // the seam: the pointed-at world opens toward 62 % (P01c ratio), viscous follow
        let focus: BottleGender | null = store.focus;
        let target: number = SEAM.rest;
        if (p) {
            target =
                SEAM.rest -
                Math.max(-SEAM.open, Math.min(SEAM.open, (p.x - 0.5) * 0.5));
            focus = p.x > m.seam ? right : right === 'men' ? 'women' : 'men';
            p.vx = damp(p.vx, 0, 0.25, dt);
        } else if (focus) {
            target = SEAM.rest + (focus === right ? -SEAM.open : SEAM.open);
        }
        m.seam = damp(m.seam, target, 0.16, dt);
        m.bulge = damp(
            m.bulge,
            p ? Math.max(-0.05, Math.min(0.05, p.vx * 0.03)) : 0,
            0.12,
            dt,
        );
        if (p) {
            m.bulgeY = damp(m.bulgeY, p.y, 0.1, dt);
        }
        u.uSeam.value = m.seam;
        u.uBulgeAmp.value = m.bulge;
        u.uBulgeY.value = m.bulgeY;

        // the nearer bottle turns to camera and steps forward; the other turns away
        for (const g of ['men', 'women'] as const) {
            const pose = poses[g];
            const onRight = g === right;
            const sign = onRight ? -1 : 1;
            if (focus === g) {
                pose.rotY = 0;
                pose.z = 0.35;
            } else if (focus) {
                pose.rotY = sign * AWAY_TURN;
                pose.z = -0.25;
            } else {
                pose.rotY = sign * REST_TURN;
                pose.z = 0;
            }
        }

        // the cursor is a light: it moves the glass highlight and the collar flare
        const tx = p ? (p.x - 0.5) * 3.2 : 0;
        const ty = p ? 1.3 + (p.y - 0.5) * 2 : 1.3;
        m.lx = damp(m.lx, tx, 0.12, dt);
        m.ly = damp(m.ly, ty, 0.12, dt);
        light.current?.position.set(m.lx, m.ly, 3.2);
        light.current?.lookAt(0, 1.2, 0);

        // the backdrop's light pools follow the bottles' projected centres
        for (const g of ['men', 'women'] as const) {
            projected.set(poses[g].x, 1.15, 0).project(camera);
            const ux = projected.x * 0.5 + 0.5;
            const uy = projected.y * 0.5 + 0.5;
            if (g === 'men') {
                u.uPools.value.x = ux;
                u.uPools.value.y = uy;
            } else {
                u.uPools.value.z = ux;
                u.uPools.value.w = uy;
            }
        }

        const settled =
            Math.abs(m.seam - target) < 1e-4 &&
            Math.abs(m.bulge) < 1e-4 &&
            Math.abs(m.lx - tx) < 1e-3 &&
            Math.abs(m.ly - ty) < 1e-3;
        if (!settled) {
            invalidate();
        }
        if (window.__night) {
            window.__night.frames += 1;
            window.__night.ready = label !== null;
        }
    });

    return (
        <>
            {men.portal}
            {women.portal}
            <mesh
                geometry={backdrop.geometry}
                material={backdrop.material}
                renderOrder={-1}
                frustumCulled={false}
            />
            {/* only the floor and the caps are diffuse: a low fill so the reflection reads */}
            <ambientLight color={tokenColor('--ivory-100')} intensity={0.55} />
            <rectAreaLight
                ref={light}
                color={tokenColor('--ivory-50')}
                intensity={2.4}
                width={0.9}
                height={3.2}
                position={[0, 1.3, 3.2]}
            />
            {label && (
                <>
                    <NightBottle
                        gender="men"
                        tier={tier}
                        env={men.texture}
                        label={label}
                        pose={poses.men}
                    />
                    <NightBottle
                        gender="women"
                        tier={tier}
                        env={women.texture}
                        label={label}
                        pose={poses.women}
                    />
                </>
            )}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
                <planeGeometry args={[30, 30]} />
                {tier === 'high' ? (
                    <MeshReflectorMaterial
                        resolution={512}
                        blur={[400, 120]}
                        mixBlur={0.8}
                        mixStrength={2.2}
                        mirror={0.85}
                        roughness={0.7}
                        depthScale={0}
                        // the reflection is multiplied by this colour and the ambient fill:
                        // a near-black floor cannot show it
                        color={tokenColor('--ivory-50').multiplyScalar(0.32)}
                        metalness={0}
                        transparent
                        alphaMap={floorAlpha}
                    />
                ) : (
                    <meshStandardMaterial
                        color={tokenColor('--navy-950')}
                        roughness={0.35}
                        metalness={0.3}
                        envMap={men.texture}
                        transparent
                        alphaMap={floorAlpha}
                    />
                )}
            </mesh>
        </>
    );
}

type Props = { store: NightStore; tier: Exclude<NightTier, 'low'> };

export default function NightScene({ store, tier }: Props) {
    const high = tier === 'high';

    return (
        <Canvas
            frameloop="demand"
            dpr={high ? [1, 1.75] : [1, 1.5]}
            gl={{
                antialias: false,
                alpha: false,
                powerPreference: 'high-performance',
                toneMapping: NoToneMapping,
                preserveDrawingBuffer: true,
            }}
            camera={{ fov: 26, near: 0.1, far: 80, position: [0, 1.55, 9.5] }}
            aria-hidden
        >
            <CameraRig />
            <Worlds store={store} tier={tier} />
            <EffectComposer
                multisampling={high ? 4 : 0}
                resolutionScale={high ? 1 : 0.5}
            >
                <Bloom
                    mipmapBlur
                    luminanceThreshold={1}
                    intensity={high ? 0.45 : 0.35}
                />
                <ToneMapping mode={ToneMappingMode.NEUTRAL} />
                <Vignette offset={0.3} darkness={0.55} />
                <Noise
                    premultiply
                    blendFunction={BlendFunction.SOFT_LIGHT}
                    opacity={high ? 0.22 : 0}
                />
            </EffectComposer>
        </Canvas>
    );
}
