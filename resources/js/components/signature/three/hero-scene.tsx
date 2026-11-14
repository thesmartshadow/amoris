// The Two Boxes in 3D: one canvas over both panels, two AMORIS bottles placed from
// the same split value as the DOM (hero-state.ts). Frames render on demand only:
// while the split, rise, sweep or pointer tilt is moving — never an idle loop.
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type { Group } from 'three';
import {
    Color,
    Mesh,
    NoToneMapping,
    PlaneGeometry,
    ShaderMaterial,
    Vector2,
    Vector3,
} from 'three';
import type { MotionValue } from 'motion/react';
import { bottleSlot } from '../hero-state';
import type { HeroState, Side } from '../hero-state';
import { Bottle, BOTTLE, sweepMaterial } from './bottle';
import { cssVar } from './materials';
import type { GlassTier } from './materials';
import { StudioEnvironment, useLabel } from './studio';

const FOV = 18;
const CAMERA_Z = 20;
const SWEEP_SECONDS = 0.9;

export type HeroSize = { width: number; height: number; spine: number };

type SceneProps = {
    state: HeroState;
    size: HeroSize;
    tier: GlassTier;
    pointer: { x: MotionValue<number>; y: MotionValue<number> };
    onReady: () => void;
    onSlow: () => void;
};

/**
 * A token as raw sRGB (0–1), resolved by the browser — the ombré stops are color-mix()
 * values, so a probe element computes them and a 1×1 canvas turns them into bytes.
 * The backdrop shader mixes in sRGB like CSS gradients do.
 */
function srgb(token: string): Color {
    const probe = document.createElement('span');
    probe.style.backgroundColor = `var(${token})`;
    document.body.appendChild(probe);
    const computed = getComputedStyle(probe).backgroundColor;
    probe.remove();
    const ctx = document.createElement('canvas').getContext('2d');
    if (!ctx) {
        return new Color(1, 1, 1);
    }
    ctx.fillStyle = computed;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;

    return new Color(r / 255, g / 255, b / 255);
}

/**
 * High tier only: the panels' ombré repainted inside the scene, so transmission
 * glass has the real background to refract. Same stops as tokens.css --ombre-*.
 */
function Backdrop({ state, size }: { state: HeroState; size: HeroSize }) {
    const invalidate = useThree((s) => s.invalidate);
    const material = useMemo(() => {
        const stop = (name: string) => parseFloat(cssVar(name)) / 100;

        return new ShaderMaterial({
            depthWrite: false,
            depthTest: false,
            uniforms: {
                uSize: { value: new Vector2(size.width, size.height) },
                uSplit: { value: state.split.get() },
                uRtl: { value: state.rtl ? 1 : 0 },
                uStops: {
                    value: new Vector3(
                        stop('--ombre-start'),
                        stop('--ombre-mid'),
                        stop('--ombre-end'),
                    ),
                },
                uMenDeep: { value: srgb('--navy-950') },
                uMen: { value: srgb('--navy-900') },
                uMenMid: { value: srgb('--ombre-men-mid') },
                uMenEnd: { value: srgb('--ombre-men-end') },
                uWomenDeep: { value: srgb('--wine-950') },
                uWomen: { value: srgb('--wine-900') },
                uWomenMid: { value: srgb('--ombre-women-mid') },
                uWomenEnd: { value: srgb('--ombre-women-end') },
                uPaper: { value: srgb('--ivory-50') },
            },
            vertexShader: /* glsl */ `
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    gl_Position = vec4(position.xy, 0.9999, 1.0);
                }
            `,
            fragmentShader: /* glsl */ `
                uniform vec2 uSize;
                uniform float uSplit;
                uniform float uRtl;
                uniform vec3 uStops;
                uniform vec3 uMenDeep, uMen, uMenMid, uMenEnd;
                uniform vec3 uWomenDeep, uWomen, uWomenMid, uWomenEnd, uPaper;
                varying vec2 vUv;
                vec3 toLinear(vec3 c) {
                    return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
                }
                void main() {
                    float fy = 1.0 - vUv.y;
                    float fx = vUv.x;
                    bool men = uRtl > 0.5 ? fx > 1.0 - uSplit : fx < uSplit;
                    vec3 deep = men ? uMenDeep : uWomenDeep;
                    vec3 field = men ? uMen : uWomen;
                    vec3 mid = men ? uMenMid : uWomenMid;
                    vec3 end = men ? uMenEnd : uWomenEnd;
                    // same stops as tokens.css --ombre-*: deep → field (30%) → field (start) → mid → end → paper
                    vec3 col = mix(deep, field, clamp(fy / 0.3, 0.0, 1.0));
                    if (fy > uStops.x) col = mix(field, mid, clamp((fy - uStops.x) / (uStops.y - uStops.x), 0.0, 1.0));
                    if (fy > uStops.y) col = mix(mid, end, clamp((fy - uStops.y) / (uStops.z - uStops.y), 0.0, 1.0));
                    if (fy > uStops.z) col = mix(end, uPaper, clamp((fy - uStops.z) / (1.0 - uStops.z), 0.0, 1.0));
                    gl_FragColor = vec4(toLinear(col), 1.0);
                    #include <colorspace_fragment>
                }
            `,
        });
    }, [state, size.width, size.height]);
    const geometry = useMemo(() => new PlaneGeometry(2, 2), []);

    useEffect(() => {
        const update = () => {
            material.uniforms.uSplit.value = state.split.get();
            invalidate();
        };

        return state.split.on('change', update);
    }, [material, state, invalidate]);

    useEffect(
        () => () => {
            material.dispose();
            geometry.dispose();
        },
        [material, geometry],
    );

    return (
        <mesh
            geometry={geometry}
            material={material}
            frustumCulled={false}
            renderOrder={-1}
        />
    );
}

function HeroBottle({
    side,
    state,
    size,
    tier,
    pointer,
    onSlow,
}: {
    side: Side;
    state: HeroState;
    size: HeroSize;
    tier: GlassTier;
    pointer: SceneProps['pointer'];
    onSlow: () => void;
}) {
    const label = useLabel();
    const ref = useRef<Group>(null);
    const sweep = useMemo(() => sweepMaterial(), []);
    const sweepStart = useRef<number | null>(null);
    const tilt = useRef({ x: 0, y: 0 });
    const slow = useRef({ frames: 0, total: 0 });
    const invalidate = useThree((s) => s.invalidate);

    useEffect(() => () => sweep.dispose(), [sweep]);

    // one sweep each time this box opens
    useEffect(
        () =>
            state.sweep.on('change', () => {
                if (state.active.get() === side) {
                    sweepStart.current = null;
                    sweep.uniforms.uSweep.value = -0.4;
                    sweepStart.current = -1;
                    invalidate();
                }
            }),
        [state, side, sweep, invalidate],
    );

    useFrame(({ clock }, delta) => {
        const group = ref.current;
        if (!group) {
            return;
        }
        let moving = false;
        const { width, height, spine } = size;
        const slot = bottleSlot(
            side,
            state.split.get(),
            width,
            height,
            spine,
            state.rtl,
        );
        // pixels → world at z = 0
        const k =
            (2 * CAMERA_Z * Math.tan(((FOV / 2) * Math.PI) / 180)) / height;
        const rise = state.rise.get();
        const scale = (slot.height * k) / BOTTLE.total;
        group.scale.setScalar(scale);
        group.position.set(
            (slot.x - width / 2) * k,
            (height / 2 - slot.baseY) * k - (1 - rise) * slot.height * 1.05 * k,
            slot.emphasis * 0.6,
        );
        // gentle pointer response, damped (≤ 3°), only on the open bottle
        const open = Math.max(0, slot.emphasis);
        const tx = pointer.x.get() * 3 * open;
        const ty = pointer.y.get() * 2 * open;
        tilt.current.x += (tx - tilt.current.x) * Math.min(1, delta * 6);
        tilt.current.y += (ty - tilt.current.y) * Math.min(1, delta * 6);
        if (
            Math.abs(tx - tilt.current.x) + Math.abs(ty - tilt.current.y) >
            0.01
        ) {
            moving = true;
        }
        group.rotation.set(
            (tilt.current.y * Math.PI) / 180,
            ((slot.turn + tilt.current.x) * Math.PI) / 180,
            0,
        );

        if (sweepStart.current !== null) {
            if (sweepStart.current < 0) {
                sweepStart.current = clock.elapsedTime;
            }
            const t = (clock.elapsedTime - sweepStart.current) / SWEEP_SECONDS;
            sweep.uniforms.uSweep.value = -0.4 + 1.8 * Math.min(1, t);
            if (t >= 1) {
                sweepStart.current = null;
            } else {
                moving = true;
            }
        }

        // tier fallback: if animated frames are slow, drop to the cheaper glass
        if (tier === 'high' && delta > 0 && delta < 0.5) {
            slow.current.frames += 1;
            slow.current.total += delta;
            if (slow.current.frames === 40) {
                if (slow.current.total / 40 > 1 / 45) {
                    onSlow();
                }
                slow.current = { frames: 0, total: 0 };
            }
        }
        if (moving) {
            invalidate();
        }
    });

    if (!label) {
        return null;
    }

    return (
        <Bottle
            ref={ref}
            gender={side}
            tier={tier}
            label={label}
            sweep={sweep}
        />
    );
}

/** Re-render whenever a shared value moves (frameloop is "demand"). */
function Invalidator({
    state,
    pointer,
}: Pick<SceneProps, 'state' | 'pointer'>) {
    const invalidate = useThree((s) => s.invalidate);
    useEffect(() => {
        const offs = [
            state.split.on('change', () => invalidate()),
            state.rise.on('change', () => invalidate()),
            pointer.x.on('change', () => invalidate()),
            pointer.y.on('change', () => invalidate()),
        ];

        return () => offs.forEach((off) => off());
    }, [state, pointer, invalidate]);

    return null;
}

function ReadyWhenDrawn({ onReady }: { onReady: () => void }) {
    const scene = useThree((s) => s.scene);
    const frames = useRef(0);
    const done = useRef(false);
    const invalidate = useThree((s) => s.invalidate);
    useFrame(() => {
        if (done.current) {
            return;
        }
        // two bottles = two groups with children once their labels exist
        let bottles = 0;
        scene.traverse((o) => {
            if (o instanceof Mesh && o.geometry.type === 'CylinderGeometry') {
                bottles += 1;
            }
        });
        if (bottles >= 2) {
            frames.current += 1;
        }
        if (frames.current >= 2) {
            done.current = true;
            onReady();
        } else {
            invalidate();
        }
    });

    return null;
}

export default function HeroScene(props: SceneProps) {
    const { state, size, tier, pointer, onReady, onSlow } = props;

    return (
        <Canvas
            frameloop="demand"
            dpr={[1, 1.5]}
            gl={{
                alpha: tier === 'low',
                antialias: true,
                powerPreference: 'high-performance',
                toneMapping: NoToneMapping,
            }}
            camera={{ fov: FOV, position: [0, 0, CAMERA_Z], near: 1, far: 60 }}
            style={{ pointerEvents: 'none' }}
            onCreated={({ gl }) => {
                gl.domElement.addEventListener('webglcontextlost', (e) => {
                    e.preventDefault();
                    onSlow();
                });
            }}
        >
            <StudioEnvironment />
            {tier === 'high' && <Backdrop state={state} size={size} />}
            {(['men', 'women'] as const).map((side) => (
                <HeroBottle
                    key={side}
                    side={side}
                    state={state}
                    size={size}
                    tier={tier}
                    pointer={pointer}
                    onSlow={onSlow}
                />
            ))}
            <Invalidator state={state} pointer={pointer} />
            <ReadyWhenDrawn onReady={onReady} />
        </Canvas>
    );
}
