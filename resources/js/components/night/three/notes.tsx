// S3-B — the notes (STORYBOARD v3): three particle groups rise from the collar and settle
// as the double-Λ monogram above the bottle — base = the feet, heart = the legs, top = the
// apex — inside its hairline frame. S0 drew the monogram with light; here scent builds it.
// The DOM labels (a real <dl>) are anchored to the projected feet / legs / apex.
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
    AdditiveBlending,
    BufferAttribute,
    BufferGeometry,
    LineBasicMaterial,
    ShaderMaterial,
    Vector3,
} from 'three';
import type { LineLoop, Points } from 'three';
import { monogram } from '@/components/brand/logo-paths';
import { tokenColor } from '@/components/signature/three/materials';
import notesFrag from '../shaders/notes.frag.glsl?raw';
import notesVert from '../shaders/notes.vert.glsl?raw';
import type { NightStore } from '../store';
import { storyStage } from '../story';

/** monogram placement above the bottle (frame y 2.75 – 3.95: clears the cap at 2.62) */
const MONO = { bottom: 2.75, height: 1.2, z: 0.05 } as const;
export type NoteGroup = 'top' | 'heart' | 'base';
/** label anchors: apex, legs, feet */
export const NOTE_ANCHORS: Record<NoteGroup, Vector3> = {
    // on the frame's outer edge, level with the apex / the legs / the feet: labels never
    // cross the hairline frame
    top: new Vector3(0.74, MONO.bottom + MONO.height - 0.1, MONO.z),
    heart: new Vector3(0.74, MONO.bottom + 0.6, MONO.z),
    base: new Vector3(0.74, MONO.bottom + 0.1, MONO.z),
};

function rand(i: number, k: number) {
    const a = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;

    return a - Math.floor(a);
}

/** the heart group's colour per story bottle (gender-600, lifted) */
function heartColour(gender: 'men' | 'women') {
    return tokenColor(
        gender === 'men' ? '--navy-600' : '--wine-600',
    ).multiplyScalar(1.8);
}

function build(count: number, gender: 'men' | 'women') {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', monogram.d);
    const total = path.getTotalLength();
    const [vbW, vbH] = monogram.viewBox.split(' ').slice(2).map(Number);
    const scale = MONO.height / vbH;
    const colours = {
        top: tokenColor('--foil-300'),
        heart: heartColour(gender),
        base: tokenColor('--foil-600'),
    };
    const pos = new Float32Array(count * 3);
    const start = new Float32Array(count * 3);
    const ctrl = new Float32Array(count * 3);
    const delay = new Float32Array(count);
    const colour = new Float32Array(count * 3);
    const hearts: number[] = [];
    for (let i = 0; i < count; i++) {
        const pt = path.getPointAtLength((i / count) * total);
        const x = (pt.x - vbW / 2) * scale;
        const y = MONO.bottom + MONO.height - pt.y * scale;
        pos.set([x, y, MONO.z], i * 3);
        const group: NoteGroup =
            y > MONO.bottom + 0.8
                ? 'top'
                : y > MONO.bottom + 0.2
                  ? 'heart'
                  : 'base';
        // from the collar, a curved rise with a lateral swing
        start.set(
            [
                (rand(i, 1) - 0.5) * 0.12,
                2.42 + rand(i, 2) * 0.08,
                (rand(i, 3) - 0.5) * 0.12,
            ],
            i * 3,
        );
        ctrl.set(
            [
                x * 0.3 + (rand(i, 4) - 0.5) * 0.8,
                y + 0.15 + rand(i, 5) * 0.35,
                0.3 + rand(i, 6) * 0.5,
            ],
            i * 3,
        );
        delay[i] = { base: 0, heart: 0.1, top: 0.2 }[group] + rand(i, 7) * 0.15;
        if (group === 'heart') {
            hearts.push(i);
        }
        const c = colours[group];
        colour.set([c.r, c.g, c.b], i * 3);
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('aStart', new BufferAttribute(start, 3));
    geo.setAttribute('aCtrl', new BufferAttribute(ctrl, 3));
    geo.setAttribute('aDelay', new BufferAttribute(delay, 1));
    geo.setAttribute('aColor', new BufferAttribute(colour, 3));
    // the monogram's hairline frame
    const w = (vbW * scale) / 2 + 0.14;
    const frame = new BufferGeometry().setFromPoints([
        new Vector3(-w, MONO.bottom - 0.07, MONO.z),
        new Vector3(w, MONO.bottom - 0.07, MONO.z),
        new Vector3(w, MONO.bottom + MONO.height + 0.07, MONO.z),
        new Vector3(-w, MONO.bottom + MONO.height + 0.07, MONO.z),
    ]);

    return { geo, frame, hearts };
}

export function Notes({ store, count }: { store: NightStore; count: number }) {
    const gl = useThree((s) => s.gl);
    const points = useRef<Points>(null);
    const frameLine = useRef<LineLoop>(null);
    const parts = useMemo(() => {
        const { geo, frame, hearts } = build(count, 'men');

        return {
            geo,
            frame,
            hearts,
            built: 'men' as 'men' | 'women',
            frameMat: new LineBasicMaterial({
                color: tokenColor('--foil-500'),
                transparent: true,
                opacity: 0,
            }),
            mat: new ShaderMaterial({
                vertexShader: notesVert,
                fragmentShader: notesFrag,
                transparent: true,
                depthWrite: false,
                blending: AdditiveBlending,
                uniforms: {
                    uP: { value: 0 },
                    uSize: { value: 3.6 },
                    uPixelRatio: { value: 1 },
                },
            }),
        };
    }, [count]);
    useEffect(
        () => () => {
            parts.geo.dispose();
            parts.frame.dispose();
            parts.frameMat.dispose();
            parts.mat.dispose();
        },
        [parts],
    );

    useFrame(() => {
        const n = store.phase === 'worlds' ? storyStage(store.story).notes : 0;
        // round 4 (director r4): the heart notes follow the story bottle (they were built once
        // from a stale gender: navy notes over the wine bottle)
        if (parts.built !== store.storyGender) {
            parts.built = store.storyGender;
            const c = heartColour(parts.built);
            const attr = parts.geo.getAttribute('aColor');
            for (const i of parts.hearts) {
                attr.setXYZ(i, c.r, c.g, c.b);
            }
            attr.needsUpdate = true;
        }
        parts.mat.uniforms.uP.value = n;
        parts.mat.uniforms.uPixelRatio.value = gl.getPixelRatio();
        parts.frameMat.opacity = Math.max(0, (n - 0.85) / 0.15) * 0.8;
        if (points.current) {
            points.current.visible = n > 0.001;
        }
    });

    return (
        <group name="night-notes">
            <points
                ref={points}
                geometry={parts.geo}
                material={parts.mat}
                frustumCulled={false}
            />
            <lineLoop
                ref={frameLine}
                geometry={parts.frame}
                material={parts.frameMat}
            />
        </group>
    );
}
