// Each world's studio (STORYBOARD S2): drei Lightformers in a virtual scene, captured
// once into a cube map that only that world's bottle reflects and refracts. No HDR
// files; every light is a token colour.
import { Lightformer } from '@react-three/drei';
import { createPortal, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { CubeCamera, HalfFloatType, Scene, WebGLCubeRenderTarget } from 'three';
import type { CubeTexture } from 'three';
import { tokenColor } from '@/components/signature/three/materials';
import type { BottleGender } from '@/components/signature/three/materials';

type Light = {
    token: string;
    intensity: number;
    scale: [number, number];
    position: [number, number, number];
    form?: 'rect' | 'ring';
};

/** Men: navy night — cool ivory key at 45°, foil-shadow rim, navy fill light from below. Women: wine dusk — warm foil key at 35°, ivory fill, wine fill light from below. */
const studios: Record<BottleGender, { room: string; lights: Light[] }> = {
    men: {
        room: '--navy-950',
        lights: [
            {
                token: '--ivory-50',
                intensity: 1.4,
                scale: [7, 3],
                position: [0, 6, 0],
            },
            {
                token: '--ivory-50',
                // a flat face sweeping past a wide hot strip washed milky: narrower, softer
                intensity: 2.6,
                scale: [0.35, 9],
                position: [-4.2, 1, 4.2],
            },
            {
                token: '--foil-shadow',
                intensity: 3.2,
                scale: [0.5, 9],
                position: [4.5, 1, -3],
            },
            {
                token: '--navy-600',
                intensity: 0.9,
                scale: [4, 0.6],
                position: [0, -3, 4],
            },
            {
                token: '--foil-300',
                intensity: 7,
                scale: [3, 0.3],
                position: [0, 4.5, 4],
            },
            {
                token: '--ivory-50',
                intensity: 0.8,
                scale: [1.4, 1.4],
                position: [3.8, 3.4, 2.5],
                form: 'ring',
            },
        ],
    },
    women: {
        room: '--wine-950',
        lights: [
            {
                token: '--ivory-100',
                intensity: 1.2,
                scale: [7, 3],
                position: [0, 6, 0],
            },
            {
                token: '--foil-300',
                // 55° off the camera axis at half strength: its reflection leaves the front face
                intensity: 1.3,
                scale: [0.4, 9],
                position: [5.2, 1, 3.6],
            },
            {
                token: '--ivory-50',
                intensity: 1.4,
                scale: [3, 5],
                position: [-4.5, 0.5, 3],
            },
            {
                token: '--ivory-50',
                intensity: 2.6,
                scale: [0.5, 9],
                position: [-4.4, 1, -3],
            },
            {
                token: '--wine-600',
                intensity: 1,
                scale: [4, 0.6],
                position: [0, -3, 4],
            },
            {
                token: '--foil-300',
                intensity: 7,
                scale: [3, 0.3],
                position: [0, 4.5, 4],
            },
        ],
    },
};

export function useWorldEnvironment(gender: BottleGender): {
    texture: CubeTexture;
    portal: React.ReactNode;
} {
    const gl = useThree((s) => s.gl);
    const invalidate = useThree((s) => s.invalidate);
    const { scene, target, camera } = useMemo(() => {
        const target = new WebGLCubeRenderTarget(256, { type: HalfFloatType });
        const scene = new Scene();
        scene.background = tokenColor(studios[gender].room).multiplyScalar(0.5);

        return { scene, target, camera: new CubeCamera(0.1, 100, target) };
    }, [gender]);

    useEffect(() => {
        // children of the portal are mounted in this commit: capture once
        camera.update(gl, scene);
        invalidate();
    }, [camera, gl, scene, invalidate]);

    useEffect(() => () => target.dispose(), [target]);

    const portal = createPortal(
        <>
            {studios[gender].lights.map((light, i) => (
                <Lightformer
                    key={i}
                    form={light.form ?? 'rect'}
                    color={tokenColor(light.token)}
                    intensity={light.intensity}
                    scale={light.scale}
                    position={light.position}
                    target={[0, 1, 0]}
                />
            ))}
        </>,
        scene,
    );

    return { texture: target.texture, portal };
}
