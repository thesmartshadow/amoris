// A real lit card behind each bottle (STORYBOARD v3, S2): the world's colour as a matte
// card, lit by one spotlight per world, so the clear base and the ombré read against lit
// card. Its edges dissolve into the backdrop through an alpha map; it fades in with the
// worlds at the end of the unboxing.
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
    CanvasTexture,
    MeshBasicMaterial,
    MeshStandardMaterial,
    Object3D,
    PlaneGeometry,
    SRGBColorSpace,
} from 'three';
import type { SpotLight } from 'three';
import { cssVar, tokenColor } from '@/components/signature/three/materials';
import { filmAt } from '../film';
import type { NightStore } from '../store';

const CARD = { w: 1.7, h: 4.4, z: -3.0, y: 2.0, x: 1.0 } as const;

/**
 * The card: ivory behind the bottle's lower 0.9 units (so the clear glass and the thick base
 * read clear), blending into the world's colour by 1.5 units (STORYBOARD v3, director r3).
 */
function cardGradient(field: string): CanvasTexture {
    const el = document.createElement('canvas');
    el.width = 4;
    el.height = 256;
    const ctx = el.getContext('2d');
    if (ctx) {
        const bottom = CARD.y - CARD.h / 2;
        const at = (y: number) => 1 - (y - bottom) / CARD.h;
        const g = ctx.createLinearGradient(0, 0, 0, 256);
        g.addColorStop(0, cssVar(field));
        g.addColorStop(at(1.0), cssVar(field));
        g.addColorStop(at(0.45), cssVar('--ivory-100'));
        g.addColorStop(1, cssVar('--ivory-100'));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 4, 256);
    }
    const tex = new CanvasTexture(el);
    tex.colorSpace = SRGBColorSpace;

    return tex;
}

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
                map: cardGradient(token),
                roughness: 0.9,
                metalness: 0,
                transparent: true,
                alphaMap: alpha,
                depthWrite: false,
            });
        const targetMen = new Object3D();
        const targetWomen = new Object3D();
        targetMen.position.set(menSide * 0.8, 0.45, CARD.z);
        targetWomen.position.set(-menSide * 0.8, 0.45, CARD.z);

        return {
            alpha,
            geo: new PlaneGeometry(CARD.w, CARD.h),
            men: card('--navy-900'),
            women: card('--wine-900'),
            targetMen,
            targetWomen,
            // a thin light line behind each base: the 0.21 H glass base visibly bends it
            strip: new PlaneGeometry(1.2, 0.04),
            stripMat: new MeshBasicMaterial({
                // a dim sand line, not a white bar: it must not slice the bottle's print
                color: tokenColor('--sand-300'),
                transparent: true,
            }),
        };
    }, [menSide]);

    useEffect(
        () => () => {
            parts.alpha.dispose();
            parts.geo.dispose();
            parts.men.map?.dispose();
            parts.women.map?.dispose();
            parts.men.dispose();
            parts.women.dispose();
            parts.strip.dispose();
            parts.stripMat.dispose();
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
        const film = filmAt(filming ? store.film : 99);
        const coll = store.phase === 'collection' || store.phase === 'pour';
        // the cards and the line belong to the S2 studio: they leave as the story starts
        const away = 1 - Math.min(1, store.story / 0.1);
        const worlds = coll ? 0 : film.worlds * away;
        const lights = coll ? 0 : film.s2Lights * away;
        parts.men.opacity = parts.women.opacity = worlds;
        parts.stripMat.opacity = lights * 0.4;
        if (spotMen.current && spotWomen.current) {
            spotMen.current.intensity = spotWomen.current.intensity =
                38 * lights;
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
            {[menSide, -menSide].map((side) => (
                <mesh
                    key={side}
                    geometry={parts.strip}
                    material={parts.stripMat}
                    position={[side * 0.8, 0.12, -0.6]}
                />
            ))}
            {[
                { ref: spotMen, side: menSide },
                { ref: spotWomen, side: -menSide },
            ].map(({ ref, side }) => (
                <spotLight
                    key={side}
                    ref={ref}
                    color={tokenColor('--ivory-100')}
                    intensity={0}
                    angle={0.3}
                    penumbra={1}
                    distance={14}
                    decay={2}
                    position={[side * 0.8, 3.6, 3.0]}
                />
            ))}
        </>
    );
}
