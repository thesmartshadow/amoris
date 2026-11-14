// Bottle studio: one bottle, framed, for the AVIF stills (front and ¾) and for
// checking the model against the photos. Client-only, loaded with import().
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CanvasTexture, Group } from 'three';
import { NoToneMapping } from 'three';
import { Bottle, BOTTLE, sweepMaterial } from './bottle';
import { createStudioEnvironment } from './environment';
import { labelTexture } from './materials';
import type { BottleGender, GlassTier } from './materials';

declare global {
    interface Window {
        __amorisBottleReady?: boolean;
    }
}

export function StudioEnvironment() {
    const gl = useThree((s) => s.gl);
    const scene = useThree((s) => s.scene);
    const invalidate = useThree((s) => s.invalidate);

    useEffect(() => {
        const env = createStudioEnvironment(gl);
        scene.environment = env;
        invalidate();

        return () => {
            scene.environment = null;
            env.dispose();
        };
    }, [gl, scene, invalidate]);

    return null;
}

/** @param scale 1 = the 1024 × 2048 print; 0.5 for phones (night lab, round 4) */
export function useLabel(scale = 1): CanvasTexture | null {
    const [label, setLabel] = useState<CanvasTexture | null>(null);

    useEffect(() => {
        let alive = true;
        let made: CanvasTexture | null = null;
        void labelTexture(scale).then((tex) => {
            made = tex;
            if (alive) {
                setLabel(tex);
            } else {
                tex.dispose();
            }
        });

        return () => {
            alive = false;
            made?.dispose();
        };
    }, [scale]);

    return label;
}

/** Renders a few frames after the bottle mounts, then flags the still as ready for capture. */
function ReadySignal() {
    const frames = useRef(0);
    const invalidate = useThree((s) => s.invalidate);
    useEffect(() => invalidate(), [invalidate]);
    useFrame(() => {
        frames.current += 1;
        if (frames.current < 4) {
            invalidate();
        } else {
            window.__amorisBottleReady = true;
        }
    });

    return null;
}

function StudioBottle({
    gender,
    tier,
    angle,
}: {
    gender: BottleGender;
    tier: GlassTier;
    angle: number;
}) {
    const label = useLabel();
    const sweep = useMemo(() => sweepMaterial(), []);
    const ref = useRef<Group>(null);

    useEffect(() => () => sweep.dispose(), [sweep]);

    if (!label) {
        return null;
    }

    return (
        <group
            rotation={[0, (angle * Math.PI) / 180, 0]}
            position={[0, -BOTTLE.total / 2, 0]}
        >
            <Bottle
                ref={ref}
                gender={gender}
                tier={tier}
                label={label}
                sweep={sweep}
            />
            <ReadySignal />
        </group>
    );
}

export default function BottleStudio({
    gender,
    tier = 'low',
    angle = 0,
}: {
    gender: BottleGender;
    tier?: GlassTier;
    angle?: number;
}) {
    return (
        <Canvas
            frameloop="demand"
            dpr={[1, 2]}
            gl={{
                alpha: true,
                antialias: true,
                preserveDrawingBuffer: true,
                toneMapping: NoToneMapping,
            }}
            camera={{ fov: 20, position: [0, 0.35, 9.2], near: 0.1, far: 50 }}
            onCreated={({ camera }) => camera.lookAt(0, 0, 0)}
        >
            <StudioEnvironment />
            <StudioBottle gender={gender} tier={tier} angle={angle} />
        </Canvas>
    );
}
