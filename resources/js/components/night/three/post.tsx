// The night's tier-gated post (bloom on emissive light, neutral tone mapping, vignette, grain
// on HIGH) — its own chunk since P04, so postprocessing evaluates in a task of its own, and
// its programs are compiled ahead of the first frame (phone telemetry). Grain and vignette are
// a lens on the night, never on paper (collection).
import { useFrame, useThree } from '@react-three/fiber';
import {
    Bloom,
    EffectComposer,
    Noise,
    ToneMapping,
    Vignette,
} from '@react-three/postprocessing';
import { BlendFunction, ToneMappingMode } from 'postprocessing';
import type {
    BloomEffect,
    EffectComposer as EffectComposerImpl,
    NoiseEffect,
    VignetteEffect,
} from 'postprocessing';
import { useEffect, useRef } from 'react';
import {
    BufferGeometry,
    Float32BufferAttribute,
    HalfFloatType,
    Mesh,
    OrthographicCamera,
    WebGLRenderTarget,
} from 'three';
import type { Material } from 'three';
import { nextSlot, perfOn, reportTime, timed } from '../config';
import type { NightStore } from '../store';

/** every shader material a composer's passes and effects hold (EffectPass, bloom's luminance
 *  and mipmap blur passes, copy passes) — never the renderer or the scene graph */
function passMaterials(passes: readonly object[]): Material[] {
    const found = new Set<Material>();
    const seen = new WeakSet<object>();
    const skip = new Set([
        'renderer',
        'scene',
        'camera',
        'mainScene',
        'mainCamera',
        'parent',
        'children',
        'geometry',
        'uniforms',
        'defines',
    ]);
    const visit = (value: unknown, depth: number) => {
        if (
            !value ||
            typeof value !== 'object' ||
            depth > 6 ||
            seen.has(value)
        ) {
            return;
        }
        seen.add(value);
        if ((value as Material).isMaterial) {
            found.add(value as Material);

            return;
        }
        if ((value as { isTexture?: boolean }).isTexture) {
            return;
        }
        if (Array.isArray(value)) {
            value.forEach((v) => visit(v, depth + 1));

            return;
        }
        for (const [key, v] of Object.entries(value)) {
            if (!skip.has(key) && v && typeof v === 'object') {
                visit(v, depth + 1);
            }
        }
    };
    passes.forEach((pass) => visit(pass, 0));

    return [...found];
}

export default function Post({
    store,
    high,
    lite,
    onReady,
}: {
    store: NightStore;
    high: boolean;
    /** quality ladder: no bloom (tone mapping + vignette keep the night's look) */
    lite: boolean;
    /** the passes' programs are compiled (the first frame links nothing) */
    onReady: () => void;
}) {
    const composer = useRef<EffectComposerImpl>(null);
    const gl = useThree((st) => st.gl);
    // P04 (phone telemetry): the composer's programs linked inside the first frame. Compile
    // them ahead, one per frame slot, in the variant they render with (half-float buffers).
    useEffect(() => {
        if (!perfOn('warm')) {
            onReady();

            return;
        }
        let alive = true;
        void (async () => {
            for (
                let i = 0;
                i < 20 && (composer.current?.passes.length ?? 0) < 2;
                i += 1
            ) {
                await nextSlot();
            }
            const passes = composer.current?.passes ?? [];
            const materials = passMaterials(passes);
            reportTime('post passes', passes.length);
            reportTime('post materials', materials.length);
            const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
            // the passes draw one full-screen triangle with position + uv only: a geometry with
            // normals is another program variant (three's vertexNormals bit)
            const geometry = new BufferGeometry();
            geometry.setAttribute(
                'position',
                new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
            );
            geometry.setAttribute(
                'uv',
                new Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2),
            );
            const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType });
            // the last pass draws to the screen (sRGB output): its variant too
            const toScreen = (
                passes.at(-1) as { fullscreenMaterial?: Material } | undefined
            )?.fullscreenMaterial;
            const jobs: [Material, WebGLRenderTarget | null][] = [
                ...materials.map((m): [Material, WebGLRenderTarget] => [
                    m,
                    target,
                ]),
                ...(toScreen ? [[toScreen, null] as [Material, null]] : []),
            ];
            // P08: with KHR_parallel_shader_compile the links overlap (submit all, then wait);
            // without it each compile is synchronous: one per frame slot
            const parallel = gl.extensions.has('KHR_parallel_shader_compile');
            const linking: Promise<unknown>[] = [];
            for (const [material, into] of jobs) {
                await nextSlot();
                if (!alive) {
                    break;
                }
                const mesh = new Mesh(geometry, material);
                const previous = gl.getRenderTarget();
                gl.setRenderTarget(into);
                const pending = timed(
                    `compile post ${material.name || material.type}${into ? '' : ' (screen)'}`,
                    () => gl.compileAsync(mesh, camera),
                ).catch(() => undefined);
                gl.setRenderTarget(previous);
                if (parallel) {
                    linking.push(pending);
                } else {
                    await pending;
                }
            }
            await Promise.all(linking);
            geometry.dispose();
            target.dispose();
            if (alive) {
                onReady();
            }
        })();

        return () => {
            alive = false;
        };
        // once per composer: a rung change keeps the same passes (bloom only fades)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const vignette = useRef<VignetteEffect>(null);
    const noise = useRef<NoiseEffect>(null);
    const bloom = useRef<BloomEffect>(null);
    useFrame(() => {
        const paper = store.phase === 'collection' ? 0 : 1;
        // round 4: no bloom on paper (its tone-mapped-back ivory sits above 1.0)
        if (bloom.current) {
            bloom.current.intensity = lite ? 0 : (high ? 0.45 : 0.35) * paper;
        }
        if (vignette.current) {
            vignette.current.darkness = 0.55 * paper;
        }
        if (noise.current) {
            noise.current.blendMode.opacity.value = (high ? 0.22 : 0) * paper;
        }
    });

    return (
        <EffectComposer
            ref={composer}
            multisampling={high ? 4 : 0}
            resolutionScale={high ? 1 : 0.5}
        >
            <Bloom
                ref={bloom}
                mipmapBlur
                luminanceThreshold={1}
                intensity={lite ? 0 : high ? 0.45 : 0.35}
            />
            <ToneMapping mode={ToneMappingMode.NEUTRAL} />
            <Vignette ref={vignette} offset={0.3} darkness={0.55} />
            {/* P08: the grain is HIGH only (opacity 0 below it): MID no longer computes an
                invisible noise for every pixel of the merged effect pass (phone pour/intro
                are GPU-bound in these full-screen passes) — the picture is unchanged */}
            {high ? (
                <Noise
                    ref={noise}
                    premultiply
                    blendFunction={BlendFunction.SOFT_LIGHT}
                    opacity={0.22}
                />
            ) : (
                <></>
            )}
        </EffectComposer>
    );
}
