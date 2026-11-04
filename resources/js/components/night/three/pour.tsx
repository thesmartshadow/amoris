// The ombré pour (STORYBOARD v3, S2.P): a full-screen pass drawn last on the same canvas,
// driven by store.pour (tweened by the DOM's pour driver).
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { PlaneGeometry, ShaderMaterial, Vector2 } from 'three';
import type { Mesh } from 'three';
import { tokenColor } from '@/components/signature/three/materials';
import fullscreenVert from '../shaders/fullscreen.vert.glsl?raw';
import pourFrag from '../shaders/pour.frag.glsl?raw';
import { COLLECTION_HEADER } from '../store';
import type { NightStore } from '../store';

export function PourOverlay({ store }: { store: NightStore }) {
    const size = useThree((s) => s.size);
    const mesh = useRef<Mesh>(null);
    const { material, geometry } = useMemo(
        () => ({
            geometry: new PlaneGeometry(2, 2),
            material: new ShaderMaterial({
                vertexShader: fullscreenVert,
                fragmentShader: pourFrag,
                transparent: true,
                depthTest: false,
                depthWrite: false,
                uniforms: {
                    uResolution: { value: new Vector2(1, 1) },
                    uFront: { value: 0 },
                    uClear: { value: 0 },
                    uDim: { value: 0 },
                    uHeader: { value: COLLECTION_HEADER },
                    uFadeAll: { value: 0 },
                    uTop: { value: tokenColor('--navy-950') },
                    uMid: { value: tokenColor('--navy-900') },
                    uFoil: { value: tokenColor('--foil-500') },
                },
            }),
        }),
        [],
    );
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
            material.dispose();
            geometry.dispose();
        },
        [material, geometry],
    );

    useFrame(() => {
        const pour = store.pour;
        if (mesh.current) {
            mesh.current.visible = pour !== null;
        }
        if (!pour) {
            return;
        }
        const u = material.uniforms;
        // round 4: the clear end rises in full view; only after it has landed does the overlay
        // hand over (200 ms) to the identical header underneath. Dissolving it during the
        // rise (as before) hid the rise: the director saw "unchanged navy, then the page".
        u.uFadeAll.value = pour.fade;
        u.uResolution.value.set(size.width, size.height);
        u.uFront.value = pour.front;
        u.uClear.value = pour.clear;
        u.uDim.value = pour.dim;
        // back to the night: the pour drains away whole, no header to land on
        u.uHeader.value = pour.to === 'night' ? 0 : COLLECTION_HEADER;
        u.uTop.value.copy(colours[pour.to][0]);
        u.uMid.value.copy(colours[pour.to][1]);
    });

    return (
        <mesh
            ref={mesh}
            name="night-pour"
            geometry={geometry}
            material={material}
            renderOrder={1000}
            frustumCulled={false}
            visible={false}
        />
    );
}
