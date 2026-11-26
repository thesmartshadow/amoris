// The night canvas (STORYBOARD v2): one canvas, one camera. S1 unboxing (film clock in
// the store), S2 two worlds split by the seam, the AMORIS bottles in their own studios,
// a reflective floor with the box's opening cut out, the cursor as a light, tier-gated
// post. Client-only, loaded with import() after first paint.
import { MeshReflectorMaterial, useFBO } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
    CanvasTexture,
    Color,
    Mesh,
    MeshBasicMaterial,
    NoToneMapping,
    Path,
    PMREMGenerator,
    PlaneGeometry,
    Scene,
    ShaderMaterial,
    Shape,
    ShapeGeometry,
    Texture,
    Vector2,
    Vector3,
    WebGLRenderer,
    WebGLRenderTarget,
} from 'three';
import type { Object3D, PerspectiveCamera, RectAreaLight } from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { createStudioEnvironment } from '@/components/signature/three/environment';
import { tokenColor } from '@/components/signature/three/materials';
import type { BottleGender } from '@/components/signature/three/materials';
import { useLabel } from '@/components/signature/three/studio';
import { nextTask } from '@/lib/yield';
import { filmAt } from '../film';
import {
    enqueueSlot,
    isPhone,
    nextSlot,
    nightConfig,
    perfOn,
    reportTime,
    timed,
} from '../config';
import fullscreenVert from '../shaders/fullscreen.vert.glsl?raw';
import worldsFrag from '../shaders/worlds.frag.glsl?raw';
import { OMBRE } from '../ombre.generated';
import ombreFrag from '../shaders/ombre.frag.glsl?raw';
import { COLLECTION_HEADER, collectionHeader } from '../store';
import type { NightStore, NightTier } from '../store';
import { AmorisBox, BOX, BOX_WIDTH, preparePinstripeMaps } from './box';
import {
    BOTTLE_PIECES,
    NightBottle,
    prepareBottlePiece,
    restPose,
} from './night-bottle';
import { orbit, S4, storyCurves, storyParam, storyStage } from '../story';
import { monogram } from '@/components/brand/logo-paths';
import { Notes, NOTE_ANCHORS } from './notes';
import { Plinths, PLINTH } from './plinths';
import { PourOverlay } from './pour';
import { FrameScheduler, QualityGovernor } from './frame-scheduler';
import { LADDER } from '../quality';
import { Sweeps } from './sweep';
import { inverseNeutral } from './tone';
import type { BottlePose } from './night-bottle';
import { useWorldEnvironment } from './world-env';

/** P08 (host trace: a third of the 3D chunk's evaluation): the area lights' lookup tables are
 *  built in the first start-up slot (before any program compiles), not at module load */
let areaLightsReady = false;
function prepareAreaLights(): void {
    if (!areaLightsReady) {
        areaLightsReady = true;
        RectAreaLightUniformsLib.init();
    }
}

const SEAM = { rest: 0.5, open: 0.04 } as const;
/** 'warm' mount stages, one idle task each (P04 phone telemetry): 1 box, 2 sweeps + plinths,
 *  3 floor, 4 the men's bottle, 5 the women's bottle (once the print and both studios exist),
 *  6 the notes */
const STAGES = 6;
const REST_TURN = (18 * Math.PI) / 180;
const AWAY_TURN = (22 * Math.PI) / 180;
const FOCUS_TURN = (6 * Math.PI) / 180;
const BOTTLE_X = 0.8;
/** the house bottle's full height, cap included (signature/three/bottle.tsx BOTTLE.total) */
const BOTTLE_TOTAL = 2.62;
const STAMP_HEIGHT = 0.31;
const MONO_RATIO = (() => {
    const [, , w, h] = monogram.viewBox.split(' ').map(Number);

    return h / w;
})();

function damp(current: number, target: number, tau: number, dt: number) {
    return current + (target - current) * (1 - Math.exp(-dt / tau));
}

function lerp(a: number, b: number, t: number) {
    return a + (b - a) * t;
}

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

/** A 30 × 30 floor with the box's opening cut out (the box is recessed: its rim is the floor). */
function floorGeometry(): ShapeGeometry {
    const size = 30;
    const shape = new Shape();
    shape.moveTo(-size / 2, -size / 2);
    shape.lineTo(size / 2, -size / 2);
    shape.lineTo(size / 2, size / 2);
    shape.lineTo(-size / 2, size / 2);
    shape.closePath();
    // the plane is rotated −90° about x: shape y = −world z
    const hole = new Path();
    const x = BOX_WIDTH / 2;
    const near = -(BOX.z + BOX.depth / 2);
    const far = -(BOX.z - BOX.depth / 2);
    hole.moveTo(-x, near);
    hole.lineTo(x, near);
    hole.lineTo(x, far);
    hole.lineTo(-x, far);
    hole.closePath();
    shape.holes.push(hole);
    const geo = new ShapeGeometry(shape);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
        uv.setXY(i, pos.getX(i) / size + 0.5, pos.getY(i) / size + 0.5);
    }

    return geo;
}

type Rest = {
    pos: Vector3;
    target: Vector3;
    fov: number;
    topDown: number;
    phone: boolean;
    /** world units across the frame at z = 0 */
    width: number;
    /** collection shot: the chosen bottle on the end side of the ombré header */
    collPos: Vector3;
    collTarget: Vector3;
    collX: number;
};

/** The S2 rest framing for any aspect (desktop: telephoto product shot; phone: wider lens). */
function restFraming(width: number, height: number, rtl: boolean): Rest {
    const aspect = width / height;
    const phone = aspect < 0.8;
    const fov = phone ? 32 : 26;
    const t = Math.tan(((fov / 2) * Math.PI) / 180);
    const needH = phone ? 6.3 : 4.05;
    const needW = phone ? 2.92 : 5.2;
    const dist = Math.max(needH / (2 * t), needW / (2 * t * aspect));
    // phones (P06 step 0): the header is 38 svh, so the shot widens to keep the bottle inside it
    const collDist = (phone ? 10 : 5.5) / (2 * t);
    // top-down height over the stamp so it matches the S0 monogram: min(28vh, 40vw)
    // (the same box as the 2D monogram: its width is ≤ 40vw, so its height ≤ 40vw × vbH/vbW)
    const frac = Math.min(0.28 * height, 0.4 * width * MONO_RATIO) / height;
    const topDown = STAMP_HEIGHT / frac / (2 * Math.tan((13 * Math.PI) / 180));

    return {
        // phones (owner, P01d close): the camera lifts 0.6 so the bottles stand lower and
        // their floor meets the headlines (no empty band between bottles and copy)
        pos: new Vector3(0, phone ? 1.8 : 1.45, dist),
        target: new Vector3(0, phone ? 1.6 : 1.3, 0),
        fov,
        topDown,
        phone,
        width: 2 * dist * t * aspect,
        collPos: new Vector3(0, 0.9, collDist),
        // phones (critic r4d D6): look lower, so the whole bottle — its thick clear base
        // included — stands inside the 38 svh header instead of being cut by the paper
        collTarget: new Vector3(0, phone ? -1.45 : 0.6, 0),
        // phones (round 4, critic r4 D7; P06: 38 svh): the bottle stays in the header, at the end
        // side beside the title (the pour's shared object survives the page change)
        collX:
            (rtl ? -1 : 1) *
            (phone
                ? collDist * t * aspect - 0.7
                : collDist * t * aspect * 0.42),
    };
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
                    uSeamGrow: { value: 1 },
                    uCollection: { value: 0 },
                    uCollectionMen: { value: 0 },
                    uHeader: { value: COLLECTION_HEADER },
                    // the paper under a collection header: tone-mapped back onto the token
                    uIvory50: {
                        value: inverseNeutral(tokenColor('--ivory-50')),
                    },
                    uHeadNavy: {
                        value: inverseNeutral(tokenColor('--navy-900')),
                    },
                    uHeadWine950: {
                        value: inverseNeutral(tokenColor('--wine-950')),
                    },
                    uHeadWine900: {
                        value: inverseNeutral(tokenColor('--wine-900')),
                    },
                    uNavy950: { value: tokenColor('--navy-950') },
                    uNavy900: { value: tokenColor('--navy-900') },
                    uNavy600: { value: tokenColor('--navy-600') },
                    uWine950: { value: tokenColor('--wine-950') },
                    uWine900: { value: tokenColor('--wine-900') },
                    uFoilShadow: { value: tokenColor('--foil-shadow') },
                    uFoil500: { value: tokenColor('--foil-500') },
                    uInk900: { value: tokenColor('--ink-900') },
                    // P10a-fixes #2 (edge.ts): the lab variant, the bottle's reflection
                    uEdge: { value: 0 },
                    uFoot: { value: new Vector3(-1e5, -1e5, 1) },
                    uReflH: { value: 100 },
                    uGlass: {
                        value: inverseNeutral(tokenColor('--bottle-glass-men')),
                    },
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

/** P10a-fixes #2 C: the collection header's ombré band and paper, a full-screen pass drawn
 *  after the floor (and its reflection) and before the pour cover (renderOrder 800 < 899). */
function useOmbreOverlay() {
    const value = useMemo(() => {
        const toned = (hex: string) => inverseNeutral(new Color(hex));
        const system = (g: 'men' | 'women') => ({
            // the reflection's tone: the field's hue at mid lightness (the generated ramp's
            // 4th stop), so the floor reads lit, never grey or pink-washed
            glass: toned(OMBRE.systems[g].header[3].hex),
            stops: OMBRE.systems[g].header.map((s) => toned(s.hex)),
            paper: toned(OMBRE.systems[g].paper),
        });
        const systems = { men: system('men'), women: system('women') };
        const material = new ShaderMaterial({
            vertexShader: fullscreenVert,
            fragmentShader: ombreFrag,
            transparent: true,
            depthTest: false,
            depthWrite: false,
            uniforms: {
                uResolution: { value: new Vector2(1, 1) },
                uOn: { value: 0 },
                uBandTop: { value: 1e5 },
                uBandBottom: { value: 1e5 },
                uStops: { value: systems.men.stops },
                uPaper: { value: systems.men.paper },
            },
        });

        return { material, geometry: new PlaneGeometry(2, 2), systems };
    }, []);
    useEffect(
        () => () => {
            value.material.dispose();
            value.geometry.dispose();
        },
        [value],
    );

    return value;
}

/** The neutral studio for the box, floor and plinths (the bottles carry their own). */
function SceneStudio({ pmrem }: { pmrem: PMREMGenerator }) {
    const gl = useThree((s) => s.gl);
    const scene = useThree((s) => s.scene);
    useEffect(() => {
        // P08 (host trace: half of the canvas mount's task): the studio is rendered and
        // pre-filtered in a start-up slot of its own, not inside the scene's first commit. It
        // runs before the box's stage (the slot chain is in order), so every program the
        // warm-up compiles already sees the environment.
        let alive = true;
        let env: Texture | null = null;
        void enqueueSlot('area-lights', prepareAreaLights, () => alive);
        // the shared generator's programs (cube, blur, GGX) compile on an empty studio in a
        // slot of their own; the real studio then only renders (and the worlds' pre-filters
        // find the GGX programs linked)
        void enqueueSlot(
            'pmrem-programs',
            () => pmrem.fromScene(new Scene(), 0.035).dispose(),
            () => alive,
        );
        void enqueueSlot(
            'scene-studio',
            () => {
                env = createStudioEnvironment(gl, pmrem);
                scene.environment = env;
            },
            () => alive,
        );

        return () => {
            alive = false;
            scene.environment = null;
            env?.dispose();
        };
    }, [gl, scene]);

    return null;
}

function Night({
    store,
    tier,
    notes,
    onWarm,
}: {
    store: NightStore;
    tier: Exclude<NightTier, 'low'>;
    /** share of the notes' particles (the quality ladder) */
    notes: number;
    /** the scene's programs are linked: the frame loop may start */
    onWarm: () => void;
}) {
    const backdrop = useWorldsBackdrop(store);
    const ombre = useOmbreOverlay();
    const gl0 = useThree((s) => s.gl);
    // one PMREM generator for both worlds: its cubemap shader compiles once
    const pmrem = useMemo(() => new PMREMGenerator(gl0), [gl0]);
    useEffect(() => () => pmrem.dispose(), [pmrem]);
    const men = useWorldEnvironment('men', pmrem);
    const women = useWorldEnvironment('women', pmrem);
    // 'half': phones get the print at 512 × 1024 (textures ≤ 1024)
    const rawLabel = useLabel(perfOn('half') && isPhone() ? 0.5 : 1);
    // 'warm': the scene mounts in stages, one idle task each (one React commit of the whole
    // tree was a 300 ms task on a 4× CPU phone profile); nothing draws until all of it is
    // compiled. The bottles come last, once their studios are pre-filtered too.
    const [stage, setStage] = useState(perfOn('warm') ? 0 : STAGES);
    useEffect(() => {
        if (stage >= STAGES) {
            return;
        }
        // the bottles wait for their print and both pre-filtered studios
        if (stage >= 3 && !(rawLabel && men.uv && women.uv)) {
            return;
        }
        let alive = true;
        // each stage commits synchronously in a frame slot of its own, timed for the telemetry;
        // the box's pinstripe maps are built in a slot of their own before its stage
        void (async () => {
            if (stage === 0) {
                await enqueueSlot(
                    'pinstripe-maps',
                    preparePinstripeMaps,
                    () => alive,
                );
            }
            // P08: the bottles' shared geometry, one piece per slot, before their stage
            if (stage === 2) {
                for (const name of BOTTLE_PIECES) {
                    await enqueueSlot(
                        `bottle-${name}`,
                        () => prepareBottlePiece(name),
                        () => alive,
                    );
                }
            }
            await nextSlot();
            if (alive) {
                timed(`mount-stage-${stage + 1}`, () =>
                    flushSync(() => setStage(stage + 1)),
                );
            }
        })();

        return () => {
            alive = false;
        };
    }, [stage, rawLabel, men.uv, women.uv]);
    const label = !perfOn('warm') || stage >= 4 ? rawLabel : null;
    const size = useThree((s) => s.size);
    const camera = useThree((s) => s.camera) as PerspectiveCamera;
    const invalidate = useThree((s) => s.invalidate);
    const gl = useThree((s) => s.gl);
    const light = useRef<RectAreaLight>(null);
    const floorAlpha = useMemo(() => radialAlpha(), []);
    const floor = useMemo(() => floorGeometry(), []);
    useEffect(
        () => () => {
            floorAlpha.dispose();
            floor.dispose();
        },
        [floorAlpha, floor],
    );
    const tmp = useMemo(
        () => ({ v: new Vector3(), a: new Vector3(), b: new Vector3() }),
        [],
    );
    const motion = useRef({
        seam: SEAM.rest as number,
        bulge: 0,
        bulgeY: 0.5,
        lx: 0,
        ly: 1.3,
        pourFrom: null as number | null,
        warm: 4,
        cam: new Vector3(),
        look: new Vector3(),
    });
    const frameloop = useThree((s) => s.frameloop);
    useEffect(() => {
        motion.current.warm = 6;
        invalidate();
    }, [label, invalidate, frameloop]);
    const floorMesh = useRef<Mesh>(null);
    /** canvas frames drawn; ready = the first complete frame (bottles + textures) */
    const frames = useRef({ count: 0, ready: false });
    const menSide = store.rtl ? 1 : -1;
    const right: BottleGender = store.rtl ? 'men' : 'women';
    const rest = useMemo(
        () => restFraming(size.width, size.height, store.rtl),
        [size.width, size.height, store.rtl],
    );
    const mirror = store.rtl ? 1 : -1;
    const curves = useMemo(
        () => storyCurves(rest, store.rtl ? 1 : -1, rest.phone),
        [rest, store.rtl],
    );
    const poses = useMemo<Record<BottleGender, BottlePose>>(
        () => ({
            men: restPose(menSide * BOTTLE_X, -menSide * REST_TURN),
            women: restPose(-menSide * BOTTLE_X, menSide * REST_TURN),
        }),
        [menSide],
    );

    // round 4b: during a pour the bottle that carries the reader draws after a depth clear
    // (renderOrder 900+), so it is the only thing in the depth buffer when the cover passes
    // are drawn: the cover goes around it, never over it, and nothing else (cradle tops,
    // floor strips) can show through as stray bars
    const depthCut = useMemo(() => {
        const mesh = new Mesh(
            new PlaneGeometry(0.001, 0.001),
            new MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
        );
        mesh.frustumCulled = false;
        mesh.renderOrder = 899;
        mesh.onBeforeRender = (renderer) => renderer.clearDepth();

        return mesh;
    }, []);
    useEffect(
        () => () => {
            depthCut.geometry.dispose();
            (depthCut.material as MeshBasicMaterial).dispose();
        },
        [depthCut],
    );
    const lifted = useRef<string | null>(null);
    useFrame(() => {
        const lift = store.pour?.lift ?? null;
        depthCut.visible = lift !== null;
        if (lifted.current === lift) {
            return;
        }
        for (const g of ['men', 'women'] as const) {
            const on = g === lift;
            scene.getObjectByName(`night-bottle-${g}`)?.traverse((o) => {
                const base = (o.userData.baseOrder ??= o.renderOrder) as number;
                o.renderOrder = on ? base + 900 : base;
            });
        }
        lifted.current = lift;
    }, -1);

    // the floor's visibility is written after drei's reflector frame (priority 0), which
    // re-shows its own mesh after its mirror pass; before the transmission pass (0.75)
    useFrame(() => {
        if (floorMesh.current) {
            // P10a-fixes #2 C: no reflective floor on a collection — its grey multiplier and
            // the box's geometry muddied the gender field (tried, 2026-11-26); the backdrop
            // draws a flat floor (worlds.frag.glsl) and the stills carry the reflection
            floorMesh.current.visible = store.phase !== 'collection';
            // round 4e (director r4d): the floor is drawn in the transparent pass, i.e. after
            // the pour's depth clear; writing depth there kept the cover off the lower ~40 %
            // of the screen during the fall. It never needs to (the bottles are drawn first).
            const mat = floorMesh.current.material as { depthWrite?: boolean };
            mat.depthWrite = false;
        }
    }, 0.5);

    // ONE transmission buffer for both bottles (no backside pass), rendered after every
    // state update of the frame: priority 0.75, after the scene's and the box's frame logic,
    // before post at 1.
    const transmission = useFBO(1024, 1024);

    useFrame(() => {
        if (tier !== 'high') {
            return;
        }
        const hidden: { visible: boolean }[] = [];
        scene.traverse((o) => {
            if (
                (o.name === 'night-glass' || o.name === 'night-print') &&
                o.visible
            ) {
                hidden.push(o);
                o.visible = false;
            }
        });
        const tone = gl.toneMapping;
        gl.setRenderTarget(transmission);
        // the EffectComposer turns autoClear off: without this, colour and depth from older
        // frames (the closed lid at t ≈ 0) stayed in the buffer and the glass refracted them
        gl.clear();
        gl.render(scene, camera);
        gl.setRenderTarget(null);
        gl.toneMapping = tone;
        for (const o of hidden) {
            o.visible = true;
        }
    }, 0.75);

    // Round 4 'warm': every program is compiled behind the SSR poster, before the canvas
    // reports ready, in the variant the frames really use. The composer, the transmission
    // buffer and the reflector all draw into render targets (linear output); compileAsync's
    // default is the screen variant, so the late programs were compiled for nothing and
    // re-linked on first use. The bottles stay hidden until their programs are linked
    // (KHR_parallel_shader_compile: off the main thread where the GPU driver allows it).
    const scene = useThree((s) => s.scene);
    const warmOn = perfOn('warm');
    const [warmed, setWarmed] = useState(!warmOn);
    useEffect(() => {
        if (!label || !warmOn || warmed || stage < STAGES) {
            return;
        }
        // P04 (phone telemetry: a 773 ms first frame): one program per idle task. Where the
        // driver has KHR_parallel_shader_compile the link runs off the main thread anyway;
        // where it has not, a whole-scene compile was one long task — spread it out.
        let alive = true;
        void (async () => {
            const target = new WebGLRenderTarget(1, 1);
            const shown: { visible: boolean }[] = [];
            scene.traverse((o) => {
                if (!o.visible) {
                    shown.push(o);
                    o.visible = true;
                }
            });
            const seen = new Set<string>();
            const meshes: Object3D[] = [];
            scene.traverse((o) => {
                const material = (o as Mesh).material;
                if (!material) {
                    return;
                }
                const list = Array.isArray(material) ? material : [material];
                if (list.some((m) => !seen.has(m.uuid))) {
                    list.forEach((m) => seen.add(m.uuid));
                    meshes.push(o);
                }
            });
            // P08: where the driver links in parallel (KHR_parallel_shader_compile) every
            // program is submitted, one per frame slot, and awaited together — the links
            // overlap instead of adding up; without it each compile is synchronous, one per slot
            const parallel = gl.extensions.has('KHR_parallel_shader_compile');
            const linking: Promise<unknown>[] = [];
            for (const object of meshes) {
                await nextSlot();
                if (!alive) {
                    break;
                }
                const previous = gl.getRenderTarget();
                gl.setRenderTarget(target);
                const pending = timed(
                    `compile ${object.name || object.type}`,
                    () => gl.compileAsync(object, camera, scene),
                ).catch(() => undefined);
                gl.setRenderTarget(previous);
                if (parallel) {
                    linking.push(pending);
                } else {
                    await pending;
                }
            }
            await Promise.all(linking);
            // P08 (phone telemetry: one 161–181 ms "upload Mesh"): every texture goes up in a
            // slot of its own before the objects draw (render targets are on the GPU already)
            const textures = new Set<Texture>();
            for (const object of meshes) {
                const material = (object as Mesh).material;
                for (const m of Array.isArray(material)
                    ? material
                    : [material]) {
                    for (const value of Object.values(m)) {
                        if (
                            value instanceof Texture &&
                            !(value as { isRenderTargetTexture?: boolean })
                                .isRenderTargetTexture &&
                            value.image
                        ) {
                            textures.add(value);
                        }
                    }
                }
            }
            for (const texture of textures) {
                await nextSlot();
                if (!alive) {
                    break;
                }
                timed(
                    `texture ${texture.name || texture.uuid.slice(0, 4)}`,
                    () => gl.initTexture(texture),
                );
            }
            // then draw each object once on its own into the 1×1 target: buffer uploads (and
            // any texture left) happen here, one object per frame slot, not in the first frame (P04:
            // the first frame was ≈ 300 ms on the phone)
            const drawn = new Map<Object3D, boolean>();
            for (const object of meshes) {
                drawn.set(object, object.visible);
            }
            for (const object of meshes) {
                await nextSlot();
                if (!alive) {
                    break;
                }
                for (const other of meshes) {
                    other.visible = other === object;
                }
                const previous = gl.getRenderTarget();
                gl.setRenderTarget(target);
                timed(`upload ${object.name || object.type}`, () =>
                    gl.render(scene, camera),
                );
                gl.setRenderTarget(previous);
            }
            for (const [object, visible] of drawn) {
                object.visible = visible;
            }
            for (const o of shown) {
                o.visible = false;
            }
            target.dispose();
            if (alive) {
                setWarmed(true);
                onWarm();
            }
        })();

        return () => {
            alive = false;
        };
    }, [label, warmOn, warmed, scene, gl, camera, onWarm, stage]);
    // the notes (particles on precomputed paths) mount as the last startup stage, so the
    // warm-up compiles them with the rest (P04: their late mount + compile was the intro's
    // long frame on the phone)
    const late = !warmOn || stage >= 6;
    // without 'warm' (A/B baseline): the P01d behaviour, late roots only, screen variant
    useEffect(() => {
        if (!label || warmOn) {
            return;
        }
        let alive = true;
        void (async () => {
            for (const name of ['night-notes', 'night-plinths', 'night-pour']) {
                const root = scene.getObjectByName(name);
                if (!root || !alive) {
                    continue;
                }
                const hidden: { visible: boolean }[] = [];
                root.traverse((o) => {
                    if (!o.visible) {
                        hidden.push(o);
                        o.visible = true;
                    }
                });
                await gl
                    .compileAsync(root, camera, scene)
                    .catch(() => undefined);
                for (const o of hidden) {
                    o.visible = false;
                }
            }
        })();

        return () => {
            alive = false;
        };
    }, [label, warmOn, scene, gl, camera]);

    useEffect(() => {
        // lab inspection hook (design lab only: configureNight)
        nightConfig().lab?.expose?.({ scene, gl });
        frames.current = { count: 0, ready: false };
    }, [scene, gl, tier]);
    // the capped scheduler replaces invalidate once warm: only re-point the store's wake (a
    // reset here re-fired onReady and restarted the film's hand-off)
    useEffect(() => {
        store.wake = invalidate;
        invalidate();

        return () => {
            store.wake = () => {};
        };
    }, [store, invalidate]);

    useFrame((_, rawDt) => {
        const dt = Math.min(rawDt, 1 / 30);
        const m = motion.current;
        const p = store.pointer;
        const u = backdrop.material.uniforms;
        const filming = store.phase === 'preload' || store.phase === 'unbox';
        const f = filmAt(filming ? store.film : 99);
        const storyActive =
            store.phase === 'worlds' && (store.story > 0.001 || store.s4 > 0);
        const stage = storyStage(store.story);
        u.uResolution.value.set(size.width, size.height);
        u.uHeader.value = collectionHeader(size.width);
        u.uEdge.value = store.edge;

        // camera: crane off the stamp → dolly into the rest framing (S1), then rest (S2)
        if (filming) {
            const c = f.crane;
            const q = 1 - c;
            const startY = rest.topDown;
            const startZ = BOX.z + 0.01;
            const endY = rest.phone ? 6.0 : 3.6;
            const endZ = rest.phone ? 18.0 : 9.4;
            const craneY = q * q * startY + 2 * q * c * 3.2 + c * c * endY;
            const craneZ = q * q * startZ + 2 * q * c * 3.0 + c * c * endZ;
            camera.position.set(
                0,
                lerp(craneY, rest.pos.y, f.dolly),
                lerp(craneZ, rest.pos.z, f.dolly),
            );
            // top-down the screen's up is the back of the box (the monogram's apex)
            camera.up.set(0, c, c - 1).normalize();
            camera.fov = lerp(26, rest.fov, f.dolly);
            camera.updateProjectionMatrix();
            camera.lookAt(
                0,
                lerp(lerp(0, rest.phone ? 0 : 0.8, c), rest.target.y, f.dolly),
                lerp(
                    lerp(BOX.z, rest.phone ? BOX.z : 0, c),
                    rest.target.z,
                    f.dolly,
                ),
            );
        } else if (storyActive) {
            // S3 spline with move – hold rhythm, then the S4 orbit; damped like a scrub
            if (store.story >= 1 && store.s4 > 0) {
                orbit(store.s4, mirror, rest.phone, tmp.a);
                tmp.b.copy(S4.centre);
                // phones / short screens (critic r4c D2): the copy band owns the bottom of the
                // screen at S4's end, so the camera looks lower and the whole bottles (bases
                // included) sit in the free area above it
                if (rest.phone) {
                    tmp.b.y -= 2.4 * store.s4;
                } else if (size.height < 500) {
                    // short landscape (critic r4d D2): the copy is an end-side column, so the
                    // camera steps back a little and frames the bottles on the start side
                    tmp.a
                        .sub(S4.centre)
                        .multiplyScalar(1 + 0.3 * store.s4)
                        .add(S4.centre);
                    tmp.b.x -= 1.4 * mirror * store.s4;
                }
            } else {
                const u = storyParam(store.story);
                curves.pos.getPoint(u, tmp.a);
                curves.target.getPoint(u, tmp.b);
            }
            m.cam.lerp(tmp.a, 1 - Math.exp(-dt / 0.08));
            m.look.lerp(tmp.b, 1 - Math.exp(-dt / 0.08));
            camera.up.set(0, 1, 0);
            camera.position.copy(m.cam);
            camera.fov = rest.fov;
            camera.updateProjectionMatrix();
            camera.lookAt(m.look);
        } else {
            // round 4: during a pour the camera travels to the collection shot (the chosen
            // bottle now stays visible above the cover, so a cut would show); at rest it holds
            const coll = store.phase === 'collection';
            const toPos = coll ? rest.collPos : rest.pos;
            const toLook = coll ? rest.collTarget : rest.target;
            if (store.pour) {
                const k = 1 - Math.exp(-dt / 0.28);
                m.cam.lerp(toPos, k);
                m.look.lerp(toLook, k);
                if (m.cam.distanceTo(toPos) > 1e-3) {
                    invalidate();
                }
            } else {
                m.cam.copy(toPos);
                m.look.copy(toLook);
            }
            camera.up.set(0, 1, 0);
            camera.position.copy(m.cam);
            camera.fov = rest.fov;
            camera.updateProjectionMatrix();
            camera.lookAt(m.look);
        }
        u.uCollection.value = store.phase === 'collection' ? 1 : 0;
        u.uCollectionMen.value = store.collection === 'men' ? 1 : 0;
        // P10a-fixes #2 C: the floor's back edge sits 16 px behind the chosen bottle's base;
        // the band and the paper (measured by the DOM header) are the ombré pass's
        const ov = ombre.material.uniforms;
        const ombreOn =
            store.phase === 'collection' &&
            store.edge === 1 &&
            store.pour === null &&
            store.band !== null &&
            store.collection !== null;
        ov.uOn.value = ombreOn ? 1 : 0;
        ov.uResolution.value.set(size.width, size.height);
        if (
            store.phase === 'collection' &&
            store.edge > 0 &&
            store.collection
        ) {
            // the chosen bottle's foot, half width and height on screen: its soft reflection
            // (C', D) is its body mirrored, fading over ¼ of its height
            tmp.v.set(rest.collX, 0, 0).project(camera);
            const fx = ((tmp.v.x + 1) / 2) * size.width;
            const fy = ((1 - tmp.v.y) / 2) * size.height;
            tmp.v.set(rest.collX + 0.5, 0, 0).project(camera);
            const half = Math.abs(((tmp.v.x + 1) / 2) * size.width - fx);
            tmp.v.set(rest.collX, BOTTLE_TOTAL, 0).project(camera);
            const height = fy - ((1 - tmp.v.y) / 2) * size.height;
            u.uFoot.value.set(fx, fy, half);
            u.uReflH.value = 0.24 * height;
            const sys = ombre.systems[store.collection];
            u.uGlass.value = sys.glass;
            ov.uStops.value = sys.stops;
            ov.uPaper.value = sys.paper;
            if (store.band) {
                // the band and the paper scroll with the page; the stage (field, floor,
                // bottle) holds still behind them, as the listing slides over it
                ov.uBandTop.value = store.band.top - window.scrollY;
                ov.uBandBottom.value = store.band.bottom - window.scrollY;
            }
        }
        u.uWorlds.value = f.worlds;
        u.uSeamGrow.value = f.seamLines;

        // the seam's spine = the projected front edges of the standing flaps (rest camera)
        if (!storyActive) {
            tmp.v
                .set((menSide * BOX.spine) / 2, 1, BOX.z + BOX.depth / 2)
                .project(camera);
            u.uSpine.value = Math.abs(tmp.v.x) * size.width;
        }

        // the seam: the pointed-at world opens toward 62 % (P01c ratio), viscous follow
        const interactive = store.phase === 'worlds' && !storyActive;
        let focus: BottleGender | null = interactive ? store.focus : null;
        let target: number = SEAM.rest;
        if (p && interactive) {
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
            p && interactive ? Math.max(-0.05, Math.min(0.05, p.vx * 0.03)) : 0,
            0.12,
            dt,
        );
        if (p) {
            m.bulgeY = damp(m.bulgeY, p.y, 0.1, dt);
        }
        // the pour: the chosen world floods sideways over the other
        const pour = store.pour;
        if (store.phase === 'pour' && pour && pour.to !== 'night') {
            m.pourFrom ??= m.seam;
            const edge = pour.to === right ? -0.08 : 1.08;
            m.seam = lerp(m.pourFrom, edge, pour.sweep);
        } else {
            m.pourFrom = null;
        }
        if (storyActive) {
            // the story bottle's world fills the frame; the seam returns for the plinths
            const edge = store.storyGender === right ? -0.08 : 1.08;
            m.seam = lerp(SEAM.rest, edge, stage.fill);
        } else if (interactive && focus) {
            store.storyGender = focus;
        }
        u.uSeam.value = m.seam;
        // (not during the film: its cue reveal owns the label's transform then)
        if (store.seamLabel && !filming) {
            store.seamLabel.style.transform = `translateX(${((m.seam - SEAM.rest) * size.width).toFixed(1)}px)`;
        }
        u.uBulgeAmp.value = m.bulge;
        u.uBulgeY.value = m.bulgeY;

        // bottles: lying in their cradles → hinged upright (S1); then the S2 turn
        for (const g of ['men', 'women'] as const) {
            const pose = poses[g];
            const side = g === 'men' ? menSide : -menSide;
            const turnSign = -side;
            if (filming) {
                const hinge = g === 'men' ? f.hingeMen : f.hingeWomen;
                const cradleTop = -0.611 + 0.609 * f.cradle;
                pose.immediate = true;
                pose.x = side * lerp(BOX.cell, BOTTLE_X, hinge);
                pose.y = lerp(cradleTop + 0.28, 0, hinge);
                pose.z = lerp(0.3, 0, hinge);
                pose.rotX = -(Math.PI / 2) * (1 - hinge);
                pose.rotY = turnSign * REST_TURN * hinge;
                continue;
            }
            pose.immediate = false;
            if (store.phase === 'pour' && pour && pour.to !== 'night') {
                // the chosen bottle steps to centre, the other is pushed out of frame
                pose.x = pour.to === g ? 0 : side * 4;
                pose.rotY = 0;
                pose.z = pour.to === g ? 0.35 : -0.5;
                continue;
            }
            if (store.phase === 'collection') {
                const chosen = store.collection === g;
                // arriving by a pour, the chosen bottle travels (damped) from the centre to its
                // header place; a direct load or the other bottle just stands there
                pose.immediate = !(store.pour && chosen);
                pose.x = chosen ? rest.collX : side * 6;
                pose.y = 0;
                pose.z = 0;
                pose.rotX = 0;
                pose.rotY = chosen
                    ? (rest.collX > 0 ? -1 : 1) * ((12 * Math.PI) / 180)
                    : 0;
                continue;
            }
            if (storyActive) {
                // S3: the story bottle steps to centre, the other leaves; S4: both on plinths
                const lead = store.storyGender === g;
                const storyX = lead
                    ? lerp(side * BOTTLE_X, 0, stage.centre)
                    : side * (BOTTLE_X + 3 * stage.centre);
                pose.x = lerp(storyX, side * BOX.cell, stage.plinths);
                pose.y = PLINTH.height * stage.plinths;
                pose.z = S4.centre.z * stage.plinths;
                pose.rotX = 0;
                pose.rotY = 0;
                pose.drain = lead ? stage.drain : 0;
                continue;
            }
            pose.drain = 0;
            // the far bottle moves: it never stands on the other world's field
            pose.x =
                side * BOTTLE_X +
                (focus && focus !== g ? (m.seam - 0.5) * rest.width : 0);
            pose.y = 0;
            pose.rotX = 0;
            if (focus === g) {
                // a slight ¾ (6°), not dead face-on: the flat face mirrored the studio and the
                // ombré washed out
                pose.rotY = turnSign * FOCUS_TURN;
                pose.z = 0.35;
            } else if (focus) {
                pose.rotY = turnSign * AWAY_TURN;
                pose.z = -0.25;
            } else {
                pose.rotY = turnSign * REST_TURN;
                pose.z = 0;
            }
        }

        // one strip light: the key sweeping the lid start → end along 27° (S1), then the
        // cursor's light sliding over the glass (S2)
        const keyOnLid = filming && f.key > 0;
        let tx: number;
        let ty: number;
        let tz: number;
        if (keyOnLid) {
            const s = lerp(0, -menSide * (BOX_WIDTH / 2), f.sweep);
            tx = s;
            ty = 1.6;
            tz =
                BOX.z +
                0.6 +
                s * menSide * 0.5 * Math.tan((27 * Math.PI) / 180);
            m.lx = tx;
            m.ly = ty;
        } else {
            tx = p ? (p.x - 0.5) * 3.2 : 0;
            ty = p ? 2.2 + (p.y - 0.5) * 1.2 : 2.2;
            tz = 4.2;
            m.lx = damp(m.lx, tx, 0.12, dt);
            m.ly = damp(m.ly, ty, 0.12, dt);
        }
        if (light.current) {
            light.current.position.set(m.lx, m.ly, tz);
            light.current.lookAt(0, keyOnLid ? 0 : 1.2, keyOnLid ? BOX.z : 0);
            // S2: a thin strip, so a face-on glass mirrors a bright bar, not a milky sheet
            light.current.intensity = keyOnLid ? 4 * f.key : 1.6 * f.s2Lights;
            light.current.width = keyOnLid ? 0.1 : 0.12;
            light.current.height = keyOnLid ? 3.2 : 2.4;
        }

        // S3-B labels: anchored to the projected feet / legs / apex of the notes' monogram
        for (const key of ['top', 'heart', 'base'] as const) {
            const el = store.labels[key];
            if (!el) {
                continue;
            }
            const a = NOTE_ANCHORS[key];
            // the labels stand on the frame's END side (left in Arabic, right in English),
            // away from the copy column on the start side (owner, P01d close)
            tmp.v.set(-a.x * mirror, a.y, a.z).project(camera);
            const shown = storyActive
                ? Math.max(0, (stage.notes - 0.75) / 0.25)
                : 0;
            el.style.opacity = String(shown);
            el.style.transform = `translate(${((tmp.v.x + 1) / 2) * size.width}px, ${((1 - tmp.v.y) / 2) * size.height}px)`;
        }
        if (storyActive && Math.abs(m.cam.distanceTo(tmp.a)) > 1e-3) {
            invalidate();
        }

        if (m.warm > 0) {
            // new meshes (the bottles) and the transmission buffers need a few frames
            m.warm -= 1;
            invalidate();
        }
        const settled =
            !filming &&
            Math.abs(m.seam - target) < 1e-4 &&
            Math.abs(m.bulge) < 1e-4 &&
            Math.abs(m.lx - tx) < 1e-3 &&
            Math.abs(m.ly - ty) < 1e-3;
        if (!settled) {
            invalidate();
        }
        {
            const f = frames.current;
            f.count += 1;
            nightConfig().lab?.onFrame?.(f.count);
            if (label !== null && warmed && !f.ready) {
                f.ready = true;
                // the frame with the bottles is drawn after this callback: report after it
                requestAnimationFrame(() => {
                    gl.domElement
                        .closest<HTMLElement>('[data-night-canvas]')
                        ?.setAttribute('data-ready', '');
                    nightConfig().lab?.onReady?.();
                    store.onReady();
                });
            }
        }
    });

    return (
        <>
            <SceneStudio pmrem={pmrem} />
            {men.portal}
            {women.portal}
            <mesh
                geometry={backdrop.geometry}
                material={backdrop.material}
                renderOrder={-1}
                frustumCulled={false}
            />
            <mesh
                geometry={ombre.geometry}
                material={ombre.material}
                renderOrder={800}
                frustumCulled={false}
            />
            {/* only the floor, box and caps are diffuse: a low fill so the reflection reads */}
            <ambientLight color={tokenColor('--ivory-100')} intensity={0.35} />
            <rectAreaLight
                ref={light}
                color={tokenColor('--ivory-50')}
                intensity={2.4}
                width={0.9}
                height={3.2}
                position={[0, 1.3, 3.2]}
            />
            {stage >= 1 && <AmorisBox store={store} />}
            {stage >= 2 && <Sweeps store={store} />}
            <PourOverlay store={store} />
            <primitive object={depthCut} />
            {late && (
                <Notes
                    store={store}
                    count={Math.round((tier === 'high' ? 1800 : 450) * notes)}
                />
            )}
            {stage >= 2 && <Plinths store={store} />}
            {label && (
                <group visible={warmed}>
                    <NightBottle
                        gender="men"
                        tier={tier}
                        env={men.texture}
                        envUv={men.uv}
                        label={label}
                        pose={poses.men}
                        buffer={tier === 'high' ? transmission.texture : null}
                    />
                    {stage >= 5 && (
                        <NightBottle
                            gender="women"
                            tier={tier}
                            env={women.texture}
                            envUv={women.uv}
                            label={label}
                            pose={poses.women}
                            buffer={
                                tier === 'high' ? transmission.texture : null
                            }
                        />
                    )}
                </group>
            )}
            {stage >= 3 && (
                <mesh
                    ref={floorMesh}
                    geometry={floor}
                    rotation={[-Math.PI / 2, 0, 0]}
                >
                    {/* P04 (critic D1): portrait framings (phone aspect) put the floor under
                        the copy band — the mirrored print showed behind the headlines and in
                        the CTAs; there the floor is the MID matte night, as approved */}
                    {tier === 'high' && !rest.phone ? (
                        <MeshReflectorMaterial
                            resolution={1024}
                            blur={[400, 120]}
                            mixBlur={0.8}
                            mixStrength={4}
                            mirror={0.85}
                            roughness={0.7}
                            depthScale={0}
                            // the reflection is multiplied by this colour and the ambient fill:
                            // a near-black floor cannot show it
                            color={tokenColor('--ivory-50').multiplyScalar(0.2)}
                            metalness={0}
                            transparent
                            alphaMap={floorAlpha}
                        />
                    ) : (
                        <meshStandardMaterial
                            color={tokenColor('--navy-950')}
                            roughness={0.35}
                            metalness={0.3}
                            envMap={men.uv ?? men.texture}
                            transparent
                            alphaMap={floorAlpha}
                        />
                    )}
                </mesh>
            )}
        </>
    );
}

/** tier-gated post, its own chunk: postprocessing evaluates in a task of its own (P04) */
/** P08: the post-processing chunk starts loading with this one and renders without Suspense
 *  once here (a lazy component's reveal is held up to 300 ms by React's Suspense throttle, and
 *  the canvas waits for the post programs before it is ready) */
type PostModule = typeof import('./post');
let postModule: PostModule | null = null;
const postPromise: Promise<PostModule> | null = import.meta.env.SSR
    ? null
    : import('./post').then((m) => (postModule = m));

function usePost(): PostModule['default'] | null {
    const [, loaded] = useState(0);
    useEffect(() => {
        if (!postModule && postPromise) {
            let alive = true;
            void postPromise.then(() => alive && loaded((n) => n + 1));

            return () => {
                alive = false;
            };
        }
    }, []);

    return postModule?.default ?? null;
}

/** lab telemetry: any shader program linked after the warm-up (a first-use cost inside an
 *  interaction frame), with when it happened */
function ProgramWatch() {
    const gl = useThree((st) => st.gl);
    const known = useRef<Set<unknown> | null>(null);
    useFrame(() => {
        const programs = gl.info.programs ?? [];
        if (known.current === null) {
            known.current = new Set(programs);

            return;
        }
        for (const program of programs) {
            if (!known.current.has(program)) {
                known.current.add(program);
                const p = program as { name?: string; cacheKey?: string };
                const key = (p.cacheKey ?? '').split(',');
                // how it differs from the closest program warmed earlier (which variant bit)
                let diff = '';
                let best = Infinity;
                for (const other of known.current) {
                    const o = (
                        (other as { cacheKey?: string }).cacheKey ?? ''
                    ).split(',');
                    if (o === key || o[0] !== key[0]) {
                        continue;
                    }
                    const d: string[] = [];
                    for (
                        let i = 0;
                        i < Math.max(o.length, key.length);
                        i += 1
                    ) {
                        if (o[i] !== key[i]) {
                            d.push(`${i}:${o[i]}>${key[i]}`);
                        }
                    }
                    if (d.length > 0 && d.length < best) {
                        best = d.length;
                        diff = d.slice(0, 3).join(' ');
                    }
                }
                reportTime(
                    `late link ${p.name || key[0]} @${Math.round(performance.now() / 100) / 10}s ${diff}`.slice(
                        0,
                        120,
                    ),
                    1,
                );
            }
        }
    }, 1001);

    return null;
}

/** lab telemetry: how long the first rendered frames took (all JS + render submission) */
function FirstFrames() {
    const gl = useThree((st) => st.gl);
    const t = useRef({ start: 0, n: 0, programs: new Set<unknown>() });
    useFrame(() => {
        t.current.start = performance.now();
        t.current.programs = new Set(gl.info.programs ?? []);
    }, -1000);
    useFrame(() => {
        const s = t.current;
        if (s.n < 3) {
            s.n += 1;
            reportTime(`first-frame-${s.n}`, performance.now() - s.start);
            // programs that still linked inside the frame (the warm-up missed them)
            for (const program of gl.info.programs ?? []) {
                if (!s.programs.has(program)) {
                    reportTime(
                        `frame-${s.n} linked ${(program as { name?: string }).name ?? '?'}`,
                        1,
                    );
                }
            }
        }
    }, 1000);

    return null;
}

type Props = {
    store: NightStore;
    /** the rung of the quality ladder (quality.ts) */
    level: number;
    /** a forced lab/debug tier: no live stepping */
    pinned: boolean;
    /** the governor measured a slow window at this rung (step `rungs` down) */
    onSlow: (ratio: number, rungs: number) => void;
    /** the GPU dropped the context: the stage falls back to the stills */
    onContextLost: () => void;
};

export default function NightScene({
    store,
    level,
    pinned,
    onSlow,
    onContextLost,
}: Props) {
    const quality = LADDER[level];
    const tier = quality.tier;
    // the film and the pour are authored at 60 fps (stable function: the scheduler's effect
    // must not restart)
    const fullRate = useMemo(
        () => () => store.phase === 'unbox' || store.pour !== null,
        [store],
    );
    const high = tier === 'high';
    // 'warm': nothing renders until every program is linked (behind the SSR poster / S0
    // cover); the first frame then only links the post-processing passes
    const [sceneWarm, setSceneWarm] = useState(!perfOn('warm'));
    const [postWarm, setPostWarm] = useState(!perfOn('warm'));
    const warmed = sceneWarm && postWarm;
    // 'cap': phones and MID run on the capped scheduler (frameloop "never" + advance)
    const capped = perfOn('cap') && (isPhone() || !high);
    // the rung's DPR ceiling, 1.5 at most on phones, never above the screen's own
    const dpr = Math.min(
        window.devicePixelRatio,
        quality.dpr,
        isPhone() ? 1.5 : quality.dpr,
    );
    // 'pdb': only the lab's poster/still capture reads the canvas back
    const { capture, lab } = nightConfig();
    const Probe = lab?.Probe;
    const Post = usePost();
    // P08 (host trace: renderer + the scene's first mount were one 138 ms task at 4× CPU): the
    // scene mounts in the task after the renderer is created (plain state, no Suspense)
    const [mounted, setMounted] = useState(false);

    return (
        <Canvas
            frameloop={capped || !warmed ? 'never' : 'demand'}
            dpr={dpr}
            // P08: built here, timed for the phone telemetry (its context creation was part of
            // the canvas mount's long task). Synchronous on purpose: with an async factory R3F
            // suspends the canvas behind a gate, and React holds that retry for up to 300 ms
            // after any Suspense boundary changed (the sections hydrating) — measured: the
            // scene mounted 365 ms late. The studio's pre-filter left this task instead.
            gl={(defaults) => {
                const renderer = timed(
                    'renderer',
                    () =>
                        new WebGLRenderer({
                            ...defaults,
                            antialias: false,
                            alpha: false,
                            powerPreference: 'high-performance',
                            preserveDrawingBuffer: !perfOn('pdb') || capture,
                        }),
                );
                renderer.toneMapping = NoToneMapping;

                return renderer;
            }}
            // near 0.25 (was 0.05): depth precision at S4 distance; the closest shot (S1
            // top-down over the stamp) stays ≥ 2.3 units away
            camera={{ fov: 26, near: 0.25, far: 80, position: [0, 1.55, 9.5] }}
            aria-hidden
            // round 4 (critic r4 N3): any pixel nothing draws is the night, not black
            onCreated={({ gl }) => {
                void nextTask().then(() => setMounted(true));
                gl.setClearColor(tokenColor('--navy-950'));
                // three's error checks query program status synchronously after every link
                // (a stall per program on some drivers): dev builds only
                gl.debug.checkShaderErrors = import.meta.env.DEV;
                reportTime(
                    'has KHR_parallel_shader_compile',
                    gl.extensions.has('KHR_parallel_shader_compile') ? 1 : 0,
                );
                // a lost context (GPU reset, memory pressure) → the stills, never a dead canvas
                gl.domElement.addEventListener(
                    'webglcontextlost',
                    (e) => {
                        e.preventDefault();
                        onContextLost();
                    },
                    { once: true },
                );
            }}
        >
            {mounted && (
                <Night
                    store={store}
                    tier={tier}
                    notes={quality.notes}
                    onWarm={() => setSceneWarm(true)}
                />
            )}
            {mounted && Post && (
                <Post
                    store={store}
                    high={high}
                    lite={quality.post === 'lite'}
                    onReady={() => setPostWarm(true)}
                />
            )}
            {warmed && <FirstFrames />}
            {warmed && nightConfig().lab && <ProgramWatch />}
            {capped && warmed && <FrameScheduler fullRate={fullRate} />}
            {/* 'dpr' (A/B switch): live quality stepping */}
            {perfOn('dpr') && !pinned && warmed && (
                <QualityGovernor level={level} onSlow={onSlow} />
            )}
            {Probe && (
                <Suspense fallback={null}>
                    <Probe />
                </Suspense>
            )}
        </Canvas>
    );
}
