// S2.P — the ombré pour's clock and its DOM half (STORYBOARD v3, round 4). The visit is
// prefetched at S2 rest; it starts once the front has landed ("covered", 1 000 ms), so the
// new page's React render happens under a still cover instead of stalling the falling
// front. The timeline waits there for the visit, so the new page is never revealed before
// it exists. Then the clear end RISES (the overlay is not dissolved while it rises: that
// hid the rise) and only afterwards hands over to the identical header underneath.
// Client-only, loaded with import().
import { gsap } from 'gsap';
import type { BottleGender } from '@/components/signature/three/materials';
import type { NightStore, Pour } from './store';

export type PourOptions = {
    store: NightStore;
    to: BottleGender | 'night';
    /** the page being left: its words clip out */
    leaving: HTMLElement | null;
    /** starts the Inertia visit (called under the full cover) */
    visit: () => void;
    /** resolves when the new page's props are in (Inertia onSuccess) */
    visited: Promise<void>;
    /** the new page is under the cover: reveal it (words, inert off, focus) */
    onReveal: () => void;
};

/** seconds into the pour when the front has covered the screen */
const COVERED = 0.88;

export function playPour({
    store,
    to,
    leaving,
    visit,
    visited,
    onReveal,
}: PourOptions): () => void {
    // round 4b (director): the bottle that carries the reader is above the cover from the
    // first frame — never swallowed, never faded back in
    const pour: Pour = {
        to,
        sweep: 0,
        dim: 0,
        front: 0,
        clear: 0,
        fade: 0,
        show: 1,
        lift: to === 'night' ? store.collection : to,
    };
    const fromWorlds = store.phase === 'worlds';
    store.pour = pour;
    store.phase = 'pour';
    store.wake();
    const wake = () => store.wake();

    const tl = gsap.timeline({
        onUpdate: wake,
        onComplete: () => {
            store.pour = null;
            store.wake();
        },
    });
    if (leaving) {
        // round 4: words leave whole (lift + fade), never clipped mid-glyph: a moving clip
        // showed dots without their letters (director r4)
        const words = leaving.querySelectorAll(
            '[data-night-word], [data-night-cue]',
        );
        tl.to(
            words,
            {
                y: '-0.3em',
                opacity: 0,
                duration: 0.22,
                ease: 'power2.in',
                stagger: 0.04,
            },
            0,
        );
    }
    if (fromWorlds) {
        tl.to(pour, { sweep: 1, duration: 0.65, ease: 'expo.inOut' }, 0);
    }
    tl.to(pour, { dim: 0.45, duration: 0.4, ease: 'power1.inOut' }, 0.25);
    tl.to(pour, { front: 1.15, duration: 0.55, ease: 'power2.inOut' }, 0.45);
    // round 4 (director r4): the visit starts as the front starts to fall (the leaving page
    // is hidden, the arriving one clipped), so it is in by the time the front lands and the
    // clear end rises on that very frame — no dead navy hold
    tl.call(visit, [], 0.45);
    // covered: wait for the visit only if it is still running, then cut the scene underneath
    // the front covers the whole screen at ≈ 0.88 s (power2.inOut reaches 1.0 of 1.15
    // there): switch then, not at the tween's slow tail (director r4b: flat navy hold)
    tl.addPause(COVERED, () => {
        void visited.then(() => {
            store.phase = to === 'night' ? 'worlds' : 'collection';
            store.collection = to === 'night' ? null : to;
            tl.resume();
        });
    });
    tl.to(pour, { dim: 0, duration: 0.4, ease: 'power1.inOut' }, COVERED);
    tl.to(pour, { clear: 1, duration: 0.7, ease: 'power3.out' }, COVERED);
    // the chosen bottle emerges above the cover as the clear end rises (it travels to its
    // header place meanwhile, damped) — the shared object never vanishes into a late fade
    tl.call(onReveal, [], COVERED + 0.15);
    // the risen ombré IS the collection header: hand over to the scene's identical one
    tl.to(pour, { fade: 1, duration: 0.2, ease: 'none' }, COVERED + 0.7);

    return () => {
        tl.kill();
        store.pour = null;
    };
}

/** history (back / forward) arrival lengths, ms — night.tsx delays its DOM rise by them */
export const ARRIVAL = { front: 450, rise: 700 } as const;

/** Round 4b — back / forward (history). The restored page is already mounted (its DOM is
 *  held under a clip by night.tsx); the canvas plays a whole pour: a front falls over the
 *  old view (450 ms p2.in), the scene switches under the full cover, the carried bottle
 *  travels to its new place (damped, above the cover throughout), the clear end rises
 *  (700 ms p3.out) and hands over. */
export function playArrival(
    store: NightStore,
    to: BottleGender | 'night',
): () => void {
    const from = store.collection;
    const pour: Pour = {
        to,
        sweep: 1,
        dim: 0,
        front: 0,
        clear: 0,
        fade: 0,
        show: 1,
        lift: to === 'night' ? from : to,
    };
    store.pour = pour;
    store.wake();
    const front = ARRIVAL.front / 1000;
    const tl = gsap.timeline({
        onUpdate: () => store.wake(),
        onComplete: () => {
            store.pour = null;
            store.wake();
        },
    });
    tl.to(pour, { dim: 0.45, duration: front, ease: 'power1.in' }, 0);
    // power1.in: the front visibly moves from the first frame (p2.in hung near the top for
    // ~200 ms, an empty-looking page — director r4d)
    tl.to(pour, { front: 1.15, duration: front, ease: 'power1.in' }, 0);
    tl.call(
        () => {
            store.phase = to === 'night' ? 'worlds' : 'collection';
            store.collection = to === 'night' ? null : to;
        },
        [],
        front,
    );
    tl.to(pour, { dim: 0, duration: 0.4, ease: 'power1.inOut' }, front);
    tl.to(
        pour,
        { clear: 1, duration: ARRIVAL.rise / 1000, ease: 'power3.out' },
        front,
    );
    tl.to(pour, { fade: 1, duration: 0.2, ease: 'none' }, front + 0.7);

    return () => {
        tl.kill();
        store.pour = null;
    };
}
