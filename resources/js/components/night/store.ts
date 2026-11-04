// Shared, mutable state between the DOM and the night canvas. The DOM writes (pointer,
// focus, phase), the scene reads every frame; nothing here re-renders React.
import type { BottleGender } from '@/components/signature/three/materials';

/** the collection page's ombré header, fraction of the viewport (night.tsx: h-[78svh]) */
export const COLLECTION_HEADER = 0.78;

export type NightTier = 'high' | 'mid' | 'low';
export type NightPhase = 'preload' | 'unbox' | 'worlds' | 'pour' | 'collection';

export type Pour = {
    to: BottleGender | 'night';
    sweep: number;
    dim: number;
    front: number;
    clear: number;
};

export type NightStore = {
    /** pointer in 0..1 (x from the left, y from the bottom); null when outside */
    pointer: { x: number; y: number; vx: number; t: number } | null;
    /** the world the person is pointing at or has focused */
    focus: BottleGender | null;
    phase: NightPhase;
    /** S1 film time in seconds (driven by a GSAP timeline) */
    film: number;
    /** the ombré pour between pages (S2.P): its tweened values, and where it goes */
    pour: Pour | null;
    /** the collection on screen (phase 'collection') */
    collection: BottleGender | null;
    /** scroll story progress 0..1 */
    story: number;
    /** start side is on the right (Arabic) */
    rtl: boolean;
    /** wakes the demand frame loop */
    wake: () => void;
    /** the canvas has drawn its first complete frame (bottles and textures in place) */
    onReady: () => void;
};

export function createNightStore(rtl: boolean): NightStore {
    return {
        pointer: null,
        focus: null,
        phase: 'worlds',
        film: 0,
        pour: null,
        collection: null,
        story: 0,
        rtl,
        wake: () => {},
        onReady: () => {},
    };
}
