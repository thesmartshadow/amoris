// The ombré pour (STORYBOARD v3, S2.P): a full-screen pass drawn last on the same canvas,
// driven by store.pour (tweened by the DOM's pour driver).
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
    GreaterDepth,
    LessEqualDepth,
    PlaneGeometry,
    ShaderMaterial,
    Vector2,
} from 'three';
import type { DepthModes, Mesh } from 'three';
import { tokenColor } from '@/components/signature/three/materials';
import fullscreenVert from '../shaders/fullscreen.vert.glsl?raw';
import pourFrag from '../shaders/pour.frag.glsl?raw';
import { COLLECTION_HEADER, collectionHeader } from '../store';
import type { NightStore } from '../store';

/**
 * Round 4: two passes of the same pour, so the chosen bottle can emerge ABOVE the cover.
 * Pass "field" (depth test, far plane): draws wherever nothing wrote depth (the backdrop).
 * Pass "objects" (GreaterDepth): draws only over geometry that wrote depth, at (1 − show).
 * During the fall show = 0, so both passes cover everything as before; on the collection
 * (only the chosen bottle writes depth there) show rises 0 → 1 with the clear end, and the
 * bottle comes through the cover while it travels to its header place.
 */
export function PourOverlay({ store }: { store: NightStore }) {
    const size = useThree((s) => s.size);
    const field = useRef<Mesh>(null);
    const objects = useRef<Mesh>(null);
    const { geometry, fieldMat, objectsMat, uniforms } = useMemo(() => {
        const shared = {
            uResolution: { value: new Vector2(1, 1) },
            uFront: { value: 0 },
            uClear: { value: 0 },
            uDim: { value: 0 },
            uHeader: { value: COLLECTION_HEADER },
            uFadeAll: { value: 0 },
            uTop: { value: tokenColor('--navy-950') },
            uMid: { value: tokenColor('--navy-900') },
            uFoil: { value: tokenColor('--foil-500') },
        };
        const make = (alphaMul: number, func: DepthModes) =>
            new ShaderMaterial({
                vertexShader: fullscreenVert,
                fragmentShader: pourFrag,
                transparent: true,
                depthTest: true,
                depthWrite: false,
                depthFunc: func,
                uniforms: { ...shared, uAlphaMul: { value: alphaMul } },
            });

        return {
            geometry: new PlaneGeometry(2, 2),
            fieldMat: make(1, LessEqualDepth),
            objectsMat: make(1, GreaterDepth),
            uniforms: shared,
        };
    }, []);
    const colours = useMemo(
        () => ({
            men: [tokenColor('--navy-950'), tokenColor('--navy-900')],
            women: [tokenColor('--wine-950'), tokenColor('--wine-900')],
            night: [tokenColor('--navy-950'), tokenColor('--navy-950')],
        }),
        [],
    );
    useEffect(
        () => () => {
            fieldMat.dispose();
            objectsMat.dispose();
            geometry.dispose();
        },
        [fieldMat, objectsMat, geometry],
    );

    useFrame(() => {
        const pour = store.pour;
        for (const m of [field.current, objects.current]) {
            if (m) {
                m.visible = pour !== null;
            }
        }
        if (!pour) {
            return;
        }
        const u = uniforms;
        // the clear end rises in full view; only after it has landed does the overlay hand
        // over (200 ms) to the identical header underneath
        u.uFadeAll.value = pour.fade;
        u.uResolution.value.set(size.width, size.height);
        u.uFront.value = pour.front;
        u.uClear.value = pour.clear;
        u.uDim.value = pour.dim;
        // back to the night: the pour drains away whole, no header to land on
        u.uHeader.value =
            pour.to === 'night' ? 0 : collectionHeader(size.width);
        u.uTop.value.copy(colours[pour.to][0]);
        u.uMid.value.copy(colours[pour.to][1]);
        objectsMat.uniforms.uAlphaMul.value = 1 - pour.show;
    });

    return (
        <group name="night-pour">
            <mesh
                ref={field}
                geometry={geometry}
                material={fieldMat}
                renderOrder={1000}
                frustumCulled={false}
                visible={false}
            />
            <mesh
                ref={objects}
                geometry={geometry}
                material={objectsMat}
                renderOrder={1001}
                frustumCulled={false}
                visible={false}
            />
        </group>
    );
}
