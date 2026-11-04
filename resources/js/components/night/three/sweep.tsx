// A real lit card behind each bottle (STORYBOARD v3, S2): the world's colour as a matte
// card, lit by one spotlight per world, so the clear base and the ombré read against lit
// card. Its edges dissolve into the backdrop through an alpha map; it fades in with the
// worlds at the end of the unboxing.
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
    CanvasTexture,
    MeshStandardMaterial,
    Object3D,
    PlaneGeometry,
} from 'three';
import type { SpotLight } from 'three';
import { tokenColor } from '@/components/signature/three/materials';
import { filmAt } from '../film';
import type { NightStore } from '../store';

const CARD = { w: 2.6, h: 4.4, z: -3.0, y: 2.0, x: 1.55 } as const;

function softEdges(): CanvasTexture {
    const el = document.createElement('canvas');
    el.width = el.height = 128;
    const ctx = el.getContext('2d');
    if (ctx) {
        const x = ctx.createLinearGradient(0, 0, 128, 0);
        x.addColorStop(0, 'black');
        x.addColorStop(0.3, 'white');
        x.addColorStop(0.7, 'white');
        x.addColorStop(1, 'black');
        ctx.fillStyle = x;
        ctx.fillRect(0, 0, 128, 128);
        // multiply by a vertical fade toward the top
        ctx.globalCompositeOperation = 'multiply';
        const y = ctx.createLinearGradient(0, 0, 0, 128);
        y.addColorStop(0, 'black');
        y.addColorStop(0.45, 'white');
        y.addColorStop(1, 'white');
        ctx.fillStyle = y;
        ctx.fillRect(0, 0, 128, 128);
    }

    return new CanvasTexture(el);
}

export function Sweeps({ store }: { store: NightStore }) {
    const menSide = store.rtl ? 1 : -1;
    const spotMen = useRef<SpotLight>(null);
    const spotWomen = useRef<SpotLight>(null);
    const parts = useMemo(() => {
        const alpha = softEdges();
        const card = (token: string) =>
            new MeshStandardMaterial({
                color: tokenColor(token),
                roughness: 0.9,
                metalness: 0,
                transparent: true,
                alphaMap: alpha,
                depthWrite: false,
            });
        const targetMen = new Object3D();
        const targetWomen = new Object3D();
        targetMen.position.set(menSide * 0.95, 1.3, CARD.z);
        targetWomen.position.set(-menSide * 0.95, 1.3, CARD.z);

        return {
            alpha,
            geo: new PlaneGeometry(CARD.w, CARD.h),
            men: card('--navy-900'),
            women: card('--wine-900'),
            targetMen,
            targetWomen,
        };
    }, [menSide]);

    useEffect(
        () => () => {
            parts.alpha.dispose();
            parts.geo.dispose();
            parts.men.dispose();
            parts.women.dispose();
        },
        [parts],
    );

    useEffect(() => {
        if (spotMen.current) {
            spotMen.current.target = parts.targetMen;
        }
        if (spotWomen.current) {
            spotWomen.current.target = parts.targetWomen;
        }
    }, [parts]);

    useFrame(() => {
        const filming = store.phase === 'preload' || store.phase === 'unbox';
        const worlds = filming ? filmAt(store.film).worlds : 1;
        parts.men.opacity = parts.women.opacity = worlds;
        if (spotMen.current && spotWomen.current) {
            spotMen.current.intensity = spotWomen.current.intensity =
                38 * worlds;
        }
    });

    return (
        <>
            <primitive object={parts.targetMen} />
            <primitive object={parts.targetWomen} />
            <mesh
                geometry={parts.geo}
                material={parts.men}
                position={[menSide * CARD.x, CARD.y, CARD.z]}
            />
            <mesh
                geometry={parts.geo}
                material={parts.women}
                position={[-menSide * CARD.x, CARD.y, CARD.z]}
            />
            {[
                { ref: spotMen, side: menSide },
                { ref: spotWomen, side: -menSide },
            ].map(({ ref, side }) => (
                <spotLight
                    key={side}
                    ref={ref}
                    color={tokenColor('--ivory-100')}
                    intensity={0}
                    angle={0.45}
                    penumbra={1}
                    distance={14}
                    decay={2}
                    position={[side * 0.8, 3.6, 3.0]}
                />
            ))}
        </>
    );
}
