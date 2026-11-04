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

export function playPour({
    store,
    to,
    leaving,
    visit,
    visited,
    onReveal,
}: PourOptions): () => void {
    const pour: Pour = {
        to,
        sweep: 0,
        dim: 0,
        front: 0,
        clear: 0,
        fade: 0,
        show: 0,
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
    tl.addPause(1.0, () => {
        void visited.then(() => {
            store.phase = to === 'night' ? 'worlds' : 'collection';
            store.collection = to === 'night' ? null : to;
            tl.resume();
        });
    });
    tl.to(pour, { dim: 0, duration: 0.4, ease: 'power1.inOut' }, 1.0);
    tl.to(pour, { clear: 1, duration: 0.7, ease: 'power3.out' }, 1.0);
    // the chosen bottle emerges above the cover as the clear end rises (it travels to its
    // header place meanwhile, damped) — the shared object never vanishes into a late fade
    tl.to(pour, { show: 1, duration: 0.35, ease: 'power2.out' }, 1.0);
    tl.call(onReveal, [], 1.15);
    // the risen ombré IS the collection header: hand over to the scene's identical one
    tl.to(pour, { fade: 1, duration: 0.2, ease: 'none' }, 1.7);

    return () => {
        tl.kill();
        store.pour = null;
    };
}

/** Round 4 — back/forward (history) arrivals: the restored page is already there, so only
 *  the pour's second half plays on the surviving canvas: covered → the clear end rises (the
 *  chosen bottle emerging) → hand-over to the identical header. */
export function playArrival(
    store: NightStore,
    to: BottleGender | 'night',
): () => void {
    const pour: Pour = {
        to,
        sweep: 1,
        dim: 0.45,
        front: 1.15,
        clear: 0,
        fade: 0,
        show: 0,
    };
    store.pour = pour;
    store.phase = to === 'night' ? 'worlds' : 'collection';
    store.collection = to === 'night' ? null : to;
    store.wake();
    const tl = gsap.timeline({
        onUpdate: () => store.wake(),
        onComplete: () => {
            store.pour = null;
            store.wake();
        },
    });
    tl.to(pour, { dim: 0, duration: 0.4, ease: 'power1.inOut' }, 0);
    tl.to(pour, { clear: 1, duration: 0.7, ease: 'power3.out' }, 0);
    tl.to(pour, { show: 1, duration: 0.35, ease: 'power2.out' }, 0);
    tl.to(pour, { fade: 1, duration: 0.2, ease: 'none' }, 0.7);

    return () => {
        tl.kill();
        store.pour = null;
    };
}
