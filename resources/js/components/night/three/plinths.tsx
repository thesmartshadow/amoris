// S4 — the AMORIS Collection (STORYBOARD v3): the display is the box layout, 13 : 3 : 13 —
// men plinth | ink spine plinth with the stamped monogram | women plinth. Card with the
// pinstripe as a surface, a foil top edge (metal, no emissive), a glossy top. Hover/focus
// lights one plinth with a foil spotlight; only its specular peak blooms.
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
    BoxGeometry,
    MeshPhysicalMaterial,
    MeshStandardMaterial,
    Object3D,
} from 'three';
import type { Group, SpotLight } from 'three';
import { setVisibleKeepLights } from './visibility';
import { tokenColor } from '@/components/signature/three/materials';
import type { NightStore } from '../store';
import { S4, storyStage } from '../story';
import { BOX } from './box';

export const PLINTH = { height: 0.9, depth: 1.6 } as const;

function damp(current: number, target: number, tau: number, dt: number) {
    return current + (target - current) * (1 - Math.exp(-dt / tau));
}

export function Plinths({ store }: { store: NightStore }) {
    const root = useRef<Group>(null);
    const spots = {
        men: useRef<SpotLight>(null),
        women: useRef<SpotLight>(null),
    };
    const level = useRef({ men: 0, women: 0 });
    const menSide = store.rtl ? 1 : -1;
    const parts = useMemo(() => {
        const card = (token: string) =>
            new MeshPhysicalMaterial({
                color: tokenColor(token),
                // the stripe at plinth scale and distance only shimmered (moiré): plain card
                // matte card: the spot and the studio should not wash navy/ink/wine to greige
                roughness: 0.6,
                envMapIntensity: 0.4,
            });
        const targets = { men: new Object3D(), women: new Object3D() };
        targets.men.position.set(
            menSide * BOX.cell,
            PLINTH.height,
            S4.centre.z,
        );
        targets.women.position.set(
            -menSide * BOX.cell,
            PLINTH.height,
            S4.centre.z,
        );

        return {
            wide: new BoxGeometry(BOX.flap, PLINTH.height, PLINTH.depth),
            narrow: new BoxGeometry(BOX.spine, PLINTH.height, PLINTH.depth),
            edge: new BoxGeometry(BOX.flap, 0.012, 0.012),
            men: card('--navy-900'),
            women: card('--wine-900'),
            spine: card('--ink-900'),
            foil: new MeshStandardMaterial({
                color: tokenColor('--foil-500'),
                metalness: 1,
                roughness: 0.18,
            }),
            targets,
        };
    }, [menSide]);
    useEffect(
        () => () => {
            parts.wide.dispose();
            parts.narrow.dispose();
            parts.edge.dispose();
            for (const m of [parts.men, parts.women, parts.spine, parts.foil]) {
                m.dispose();
            }
        },
        [parts],
    );
    useEffect(() => {
        if (spots.men.current) {
            spots.men.current.target = parts.targets.men;
        }
        if (spots.women.current) {
            spots.women.current.target = parts.targets.women;
        }
    });

    useFrame(({ invalidate }, rawDt) => {
        const dt = Math.min(rawDt, 1 / 30);
        const shown =
            store.phase === 'worlds' ? storyStage(store.story).plinths : 0;
        if (root.current) {
            // the spotlights stay in (intensity 0): toggling them recompiled every lit program
            setVisibleKeepLights(root.current, shown > 0);
            root.current.position.y = (shown - 1) * PLINTH.height;
        }
        for (const g of ['men', 'women'] as const) {
            const on = shown >= 1 && store.plinth === g ? 1 : 0;
            // 450 ms in (p2.out-like), 600 ms out
            level.current[g] = damp(level.current[g], on, on ? 0.15 : 0.2, dt);
            const s = spots[g].current;
            if (s) {
                s.intensity = 40 * level.current[g];
            }
            if (Math.abs(level.current[g] - on) > 1e-3) {
                invalidate();
            }
        }
    });

    const top = PLINTH.height / 2;

    return (
        <group ref={root} name="night-plinths">
            <primitive object={parts.targets.men} />
            <primitive object={parts.targets.women} />
            {(
                [
                    ['men', menSide * BOX.cell, parts.wide, parts.men],
                    ['spine', 0, parts.narrow, parts.spine],
                    ['women', -menSide * BOX.cell, parts.wide, parts.women],
                ] as const
            ).map(([key, x, geo, mat]) => (
                <group key={key} position={[x, top, S4.centre.z]}>
                    <mesh geometry={geo} material={mat} />
                    {key !== 'spine' && (
                        <mesh
                            geometry={parts.edge}
                            material={parts.foil}
                            position={[0, top, PLINTH.depth / 2]}
                        />
                    )}
                </group>
            ))}
            {(['men', 'women'] as const).map((g) => (
                <spotLight
                    key={g}
                    ref={spots[g]}
                    color={tokenColor('--foil-300')}
                    intensity={0}
                    angle={0.32}
                    penumbra={0.8}
                    distance={9}
                    decay={2}
                    position={[
                        (g === 'men' ? menSide : -menSide) * BOX.cell,
                        4.5,
                        0.5,
                    ]}
                />
            ))}
        </group>
    );
}
