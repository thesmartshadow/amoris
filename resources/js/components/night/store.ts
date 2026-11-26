// Shared, mutable state between the DOM and the night canvas. The DOM writes (pointer,
// focus, phase), the scene reads every frame; nothing here re-renders React.
import type { BottleGender } from '@/components/signature/three/materials';

/** the collection page's ombré header, fraction of the viewport (night.tsx: h-[78svh]) */
export const COLLECTION_HEADER = 0.78;

/** round 4 (critic r4 D7): below lg the header is 38 svh (P06 step 0, was 55), so the
 *  first products show in the first viewport (night-sections.tsx: max-lg:h-[38svh]) */
export function collectionHeader(viewportWidth: number): number {
    return viewportWidth < 1024 ? 0.38 : COLLECTION_HEADER;
}

export type NightTier = 'high' | 'mid' | 'low';
export type NightPhase = 'preload' | 'unbox' | 'worlds' | 'pour' | 'collection';

export type Pour = {
    to: BottleGender | 'night';
    sweep: number;
    dim: number;
    front: number;
    clear: number;
    /** after the clear end has risen: the overlay hands over to the identical header */
    fade: number;
    /** the chosen bottle emerges above the cover (0 = under it, 1 = fully above) */
    show: number;
    /** round 4b: the bottle that carries the reader through the pour (drawn above the
     *  cover from the first frame); null = none */
    lift: BottleGender | null;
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
    /** S3 scroll story progress 0..1 */
    story: number;
    /** S4 collection orbit progress 0..1 */
    s4: number;
    /** the bottle that carries the reader through S3 (the last focused world) */
    storyGender: BottleGender;
    /** S4: the plinth under the pointer or focus (foil spotlight) */
    plinth: BottleGender | null;
    /** S3-B labels, anchored to the projected feet / legs / apex by the scene */
    labels: Partial<Record<'top' | 'heart' | 'base', HTMLElement | null>>;
    /** round 4b: the Latin spine label (wide screens), kept centred on the moving seam */
    seamLabel: HTMLElement | null;
    /** start side is on the right (Arabic) */
    rtl: boolean;
    /** P10a-fixes: the collection header's edge (edge.ts edgeCode: 0 the old fade, 1 ombré) */
    edge: number;
    /** P10a-fixes: the ombré band's rows on the page at scroll 0, CSS px (measured by the DOM
     *  header: the canvas is lvh tall, the header svh — fractions would not line up) */
    band: { top: number; bottom: number } | null;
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
        s4: 0,
        storyGender: 'men',
        plinth: null,
        labels: {},
        seamLabel: null,
        rtl,
        edge: 0,
        band: null,
        wake: () => {},
        onReady: () => {},
    };
}
