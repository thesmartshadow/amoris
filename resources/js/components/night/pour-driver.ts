// S2.P — the ombré pour's clock and its DOM half (STORYBOARD v3). The visit starts at
// 0 ms; the timeline waits at "covered" (1 250 ms) for the visit if it is slower, so the
// new page is never revealed before it exists. Client-only, loaded with import().
import { gsap } from 'gsap';
import type { BottleGender } from '@/components/signature/three/materials';
import type { NightStore, Pour } from './store';

export type PourOptions = {
    store: NightStore;
    to: BottleGender | 'night';
    /** the page being left: its words clip out */
    leaving: HTMLElement | null;
    /** resolves when the new page's props are in (Inertia onSuccess) */
    visited: Promise<void>;
    /** the new page is under the cover: reveal it (words, inert off, focus) */
    onReveal: () => void;
};

export function playPour({
    store,
    to,
    leaving,
    visited,
    onReveal,
}: PourOptions): () => void {
    const pour: Pour = { to, sweep: 0, dim: 0, front: 0, clear: 0 };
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
        const words = leaving.querySelectorAll(
            '[data-night-word], [data-night-cue]',
        );
        tl.to(
            words,
            {
                clipPath: 'inset(-0.4em -0.1em calc(100% + 0.4em) -0.1em)',

                duration: 0.22,
                ease: 'power2.in',
                stagger: 0.04,
            },
            0,
        );
        // the fade finishes at 60 % of the clip: dots and marks never outlive their letters
        tl.to(
            words,
            { opacity: 0, duration: 0.13, ease: 'power1.in', stagger: 0.04 },
            0,
        );
    }
    if (fromWorlds) {
        tl.to(pour, { sweep: 1, duration: 0.65, ease: 'expo.inOut' }, 0);
    }
    tl.to(pour, { dim: 0.45, duration: 0.4, ease: 'power1.inOut' }, 0.25);
    tl.to(pour, { front: 1.15, duration: 0.55, ease: 'power2.inOut' }, 0.45);
    // covered: wait for the visit if it is still running, then cut the scene underneath
    tl.addPause(1.0, () => {
        void visited.then(() => {
            store.phase = to === 'night' ? 'worlds' : 'collection';
            store.collection = to === 'night' ? null : to;
            tl.resume();
        });
    });
    tl.to(pour, { dim: 0, duration: 0.4, ease: 'power1.inOut' }, 1.0);
    tl.to(pour, { clear: 1, duration: 0.7, ease: 'power3.out' }, 1.0);
    tl.call(onReveal, [], 1.15);

    return () => {
        tl.kill();
        store.pour = null;
    };
}
