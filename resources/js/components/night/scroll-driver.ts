// S3/S4 scroll (STORYBOARD v3): Lenis smooths native scroll (wheel only; touch stays
// native) on GSAP's ticker; ScrollTrigger turns the story and collection sections into
// progress values the canvas reads. Nothing is pinned; keyboard, find-in-page and anchors
// stay native. Not started under reduced motion or on LOW. Client-only, loaded with import().
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import type { NightStore } from './store';

export function startScroll(
    store: NightStore,
    story: HTMLElement,
    collection: HTMLElement,
): () => void {
    gsap.registerPlugin(ScrollTrigger);
    const touch = matchMedia('(pointer: coarse)').matches;
    const lenis = touch ? null : new Lenis({ lerp: 0.1, smoothWheel: true });
    const tick = (time: number) => lenis?.raf(time * 1000);
    if (lenis) {
        lenis.on('scroll', () => ScrollTrigger.update());
        gsap.ticker.add(tick);
        gsap.ticker.lagSmoothing(0);
    }
    const track = (trigger: HTMLElement, write: (p: number) => void) =>
        ScrollTrigger.create({
            trigger,
            start: 'top bottom',
            end: 'bottom bottom',
            onUpdate: (self) => {
                write(self.progress);
                store.wake();
            },
        });
    const a = track(story, (p) => {
        store.story = p;
        document.documentElement.style.setProperty('--night-story', String(p));
    });
    const b = track(collection, (p) => {
        store.s4 = p;
    });

    return () => {
        a.kill();
        b.kill();
        document.documentElement.style.removeProperty('--night-story');
        if (lenis) {
            gsap.ticker.remove(tick);
            lenis.destroy();
        }
    };
}
