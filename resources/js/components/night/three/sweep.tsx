// A real lit card behind each bottle (STORYBOARD v3, S2): the world's colour as a matte
// card, lit by one spotlight per world, so the clear base and the ombré read against lit
// card. Its edges dissolve into the backdrop through an alpha map; it fades in with the
// worlds at the end of the unboxing.
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
    CanvasTexture,
    MeshBasicMaterial,
    MeshStandardMaterial,
    Object3D,
    PlaneGeometry,
    SRGBColorSpace,
} from 'three';
import type { Mesh, SpotLight } from 'three';
import { cssVar, tokenColor } from '@/components/signature/three/materials';
import { filmAt } from '../film';
import { S4, storyStage } from '../story';
import { BOX } from './box';
import { PLINTH } from './plinths';
import type { NightStore } from '../store';

// round 4b (director: ivory smudges beside the bottles): seen from the S2 camera (z 7.4)
// the card 3 units behind must project exactly behind its bottle (x 0.80, 1.0 wide):
// x = 0.80 × 10.4 / 7.4 ≈ 1.12, width ≈ 1.36 (projects to ≈ 0.97 of the bottle)
const CARD = {
    w: 1.7,
    h: 4.4,
    z: -3.0,
    y: 2.0,
    x: 1.12,
    s2Width: 0.8,
} as const;

/**
 * The card: ivory behind the bottle's lower 0.9 units (so the clear glass and the thick base
 * read clear), blending into the world's colour by 1.5 units (STORYBOARD v3, director r3).
 */
function cardGradient(field: string, ivory = true): CanvasTexture {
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
        // S4 (owner, P01d close): no ivory foot. Stretched 1.5× behind the plinth bottles,
        // the ivory band read as a bar either side of each bottle
        const foot = ivory ? cssVar('--ivory-100') : cssVar(field);
        g.addColorStop(at(0.45), foot);
        g.addColorStop(1, foot);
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
    const size = useThree((st) => st.size);
    const phone = size.width / size.height < 0.8;
    const menSide = store.rtl ? 1 : -1;
    const spotMen = useRef<SpotLight>(null);
    const spotWomen = useRef<SpotLight>(null);
    const cardMen = useRef<Mesh>(null);
    const cardWomen = useRef<Mesh>(null);
    const parts = useMemo(() => {
        const alpha = softEdges();
        const card = (token: string, ivory = true) =>
            new MeshStandardMaterial({
                map: cardGradient(token, ivory),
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
            menS4: card('--navy-900', false),
            womenS4: card('--wine-900', false),
            targetMen,
            targetWomen,
            // a thin light line behind each base: the 0.21 H glass base visibly bends it
            strip: new PlaneGeometry(1.2, 0.04),
            stripMat: new MeshBasicMaterial({
                // a dim sand line, not a white bar: it must not slice the bottle's print
                color: tokenColor('--sand-300'),
                transparent: true,
                // never a depth mask for the pour's cover (it showed as two ivory bars)
                depthWrite: false,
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
            parts.menS4.map?.dispose();
            parts.womenS4.map?.dispose();
            parts.menS4.dispose();
            parts.womenS4.dispose();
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
        // S4 (round 4): the same lit card stands behind each plinth bottle, so its ombré
        // reads against light again (against the bare field the navy/wine coating vanished).
        // The cards jump while invisible (story 0.1 … 0.8) and fade back with the plinths.
        const plinths = storyStage(store.story).plinths;
        const inS4 = store.story > 0.5;
        const shown = Math.max(away, plinths);
        const worlds = coll ? 0 : film.worlds * shown;
        const lights = coll ? 0 : film.s2Lights * shown;
        parts.men.opacity = parts.women.opacity = worlds;
        parts.menS4.opacity = parts.womenS4.opacity = worlds;
        parts.stripMat.opacity = coll ? 0 : film.s2Lights * away * 0.4;
        // S4: the same card-to-bottle relation as S2 (lit field card behind the coated
        // body, ivory behind the clear base), just behind the plinth so the orbit's
        // parallax never slides it out from behind the bottle
        const lift = inS4 ? PLINTH.height : 0;
        const cardZ = inS4 ? S4.centre.z - PLINTH.depth / 2 - 0.15 : CARD.z;
        const x = inS4 ? BOX.cell : 0.8;
        for (const [card, spot, target, side, s2Mat, s4Mat] of [
            [
                cardMen.current,
                spotMen.current,
                parts.targetMen,
                menSide,
                parts.men,
                parts.menS4,
            ],
            [
                cardWomen.current,
                spotWomen.current,
                parts.targetWomen,
                -menSide,
                parts.women,
                parts.womenS4,
            ],
        ] as const) {
            card?.position.set(
                side * (inS4 ? BOX.cell : CARD.x),
                CARD.y + lift,
                cardZ,
            );
            // phones (critic r4 D4): on MID the glass is nearly clear, so the card's lit
            // band showed through and beside the base as a beige smear; the coating reads
            // without it there, so S2 on phones has no card (S4 keeps it)
            if (card) {
                card.visible = !(phone && !inS4);
                // S4 (director r4b): wider behind the plinth bottle, so the men's refraction
                // never samples the wine field (its lower third read mauve)
                card.scale.x = inS4 ? 1.5 : CARD.s2Width;
                card.material = inS4 ? s4Mat : s2Mat;
            }
            // round 4b (director): S2 aims low, so the lit pool sits only behind the clear
            // base (ivory smudges beside the bottles came from a pool reaching mid-height)
            target.position.set(side * x, (inS4 ? 0.45 : 0.15) + lift, cardZ);
            target.updateMatrixWorld();
            if (spot) {
                spot.position.set(
                    side * x,
                    3.6 + lift,
                    (inS4 ? S4.centre.z : 0) + 3.0,
                );
                spot.intensity = (inS4 ? 38 : 26) * lights;
                // S4 (director r4): a harder edge, so the lit card reads as a card, not as a
                // soft glow blob either side of the bottle
                spot.penumbra = inS4 ? 0.35 : 1;
            }
        }
    });

    return (
        <>
            <primitive object={parts.targetMen} />
            <primitive object={parts.targetWomen} />
            <mesh
                ref={cardMen}
                geometry={parts.geo}
                material={parts.men}
                position={[menSide * CARD.x, CARD.y, CARD.z]}
            />
            <mesh
                ref={cardWomen}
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
