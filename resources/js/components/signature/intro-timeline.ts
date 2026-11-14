// The unboxing intro timeline (DESIGN §10, moment 1). Loaded with import() only
// when the intro will play, so GSAP never reaches the page bundle or SSR.
import { gsap } from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import type { MotionValue } from 'motion/react';
import { gsapEase } from '@/lib/motion/tokens';

gsap.registerPlugin(DrawSVGPlugin);

declare global {
    interface Window {
        /** dev builds only: lets the lab's key-frame captures seek the intro */
        __amorisIntro?: gsap.core.Timeline;
    }
}

/** ≤ 1.8 s: draw (0.1–0.9) → open along the spine (0.85–1.3) → part → rise (1.15–1.8). */
export const INTRO_SECONDS = 1.8;

const INPUTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;

export function playIntro(
    root: HTMLElement,
    {
        rtl,
        rise,
        onDone,
    }: { rtl: boolean; rise?: MotionValue<number>; onDone: () => void },
): () => void {
    let finished = false;
    const finish = () => {
        if (finished) {
            return;
        }
        finished = true;
        rise?.set(1);
        onDone();
    };
    const skip = () => tl.progress(1);
    let tl: gsap.core.Timeline = gsap.timeline();

    const ctx = gsap.context(() => {
        const halves = gsap.utils.toArray<HTMLElement>('[data-intro-half]');
        const physicalLeft = (el: HTMLElement) =>
            (el.dataset.introHalf === 'start') !== rtl;
        const proxy = { rise: 0 };
        rise?.set(0);

        tl = gsap.timeline({ onComplete: finish });
        tl.fromTo(
            '[data-intro-line]',
            { drawSVG: '0%', opacity: 1 },
            {
                drawSVG: '100%',
                opacity: 1,
                duration: 0.55,
                stagger: 0.07,
                ease: gsapEase.inOut,
            },
            0.05,
        )
            // the printed lockup replaces the drawn lines (adds the wordmark)
            .to('[data-intro-lockup]', { opacity: 1, duration: 0.25 }, 0.6)
            .to('[data-intro-line]', { opacity: 0, duration: 0.25 }, 0.65)
            .fromTo(
                '[data-intro-wordmark]',
                { opacity: 0, clipPath: 'inset(0 100% 0 0)' },
                {
                    opacity: 1,
                    clipPath: 'inset(0 0% 0 0)',
                    duration: 0.45,
                    ease: gsapEase.out,
                },
                0.35,
            )
            // the fold's tuck slots, then the second box shows its colour
            .fromTo(
                '[data-intro-slot]',
                { drawSVG: '0%', opacity: 1 },
                { drawSVG: '100%', opacity: 1, duration: 0.3, stagger: 0.08 },
                0.6,
            )
            // the wine face wipes in from the spine outward (a colour tween passed through purple)
            .to(
                '[data-intro-wine]',
                {
                    clipPath: 'inset(0% 0% 0% 0%)',
                    duration: 0.3,
                    ease: gsapEase.inOut,
                },
                0.78,
            )
            // the box opens along the spine: the two boxes slide apart from the fold
            .to(
                halves,
                {
                    xPercent: (_i: number, el: HTMLElement) =>
                        physicalLeft(el) ? -100 : 100,
                    duration: 0.42,
                    ease: gsapEase.inOut,
                },
                1.0,
            )
            .to('[data-intro-spine]', { opacity: 0, duration: 0.25 }, 1.15)
            // each bottle rises out of its box
            .to(
                proxy,
                {
                    rise: 1,
                    duration: 0.65,
                    ease: gsapEase.out,
                    onUpdate: () => rise?.set(proxy.rise),
                },
                1.15,
            );
    }, root);

    // the cover has been up since first paint: start where the clock is, so the whole
    // intro stays ≤ 1.8 s as seen (a slow hydration skips into the draw, never extends it)
    const sincePaint = performance.now() / 1000 - 0.1;
    if (sincePaint > 0.1) {
        tl.seek(Math.min(sincePaint, INTRO_SECONDS - 0.5));
    }
    if (import.meta.env.DEV) {
        window.__amorisIntro = tl;
    }
    INPUTS.forEach((type) =>
        window.addEventListener(type, skip, { passive: true, once: true }),
    );

    return () => {
        INPUTS.forEach((type) => window.removeEventListener(type, skip));
        ctx.revert();
        finish();
    };
}
