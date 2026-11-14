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
    hero: HTMLElement | null = null,
): () => void {
    gsap.registerPlugin(ScrollTrigger);
    // round 4: the address bar showing/hiding must not refresh every trigger (a jump + a
    // layout pass mid-swipe); widths still refresh on rotation
    ScrollTrigger.config({ ignoreMobileResize: true });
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
    // round 4: the hero is the only reader of these variables. Written on <html> they
    // invalidated every element's style on each scroll update (80–135 ms tasks mid-story on
    // a 4× CPU phone profile); on the hero only its own subtree recalculates.
    const host = hero ?? document.documentElement;
    const a = track(story, (p) => {
        store.story = p;
        host.style.setProperty('--night-story', String(p));
    });
    const b = track(collection, (p) => {
        store.s4 = p;
    });
    // round 4: the bestsellers rail sits between the hero and the story, so the hero's words
    // fade with the hero's own scroll (they used to fade with the story's first 10 %)
    const c = hero
        ? ScrollTrigger.create({
              trigger: hero,
              start: 'top top',
              end: 'bottom top',
              onUpdate: (self) =>
                  host.style.setProperty('--night-hero', String(self.progress)),
          })
        : null;

    return () => {
        a.kill();
        b.kill();
        c?.kill();
        host.style.removeProperty('--night-story');
        host.style.removeProperty('--night-hero');
        if (lenis) {
            gsap.ticker.remove(tick);
            lenis.destroy();
        }
    };
}
