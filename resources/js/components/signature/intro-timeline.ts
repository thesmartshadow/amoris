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

        // where the drawn monogram lands: the spine's monogram (desktop) or the band's (mobile)
        const mono = root.querySelector<HTMLElement>('[data-intro-mono]');
        const target = [
            ...document.querySelectorAll<HTMLElement>('[data-spine-monogram]'),
        ].find((el) => el.getClientRects().length > 0);
        let land = { x: 0, y: 0, scale: 0.3 };
        if (mono && target) {
            const a = mono.getBoundingClientRect();
            const b = target.getBoundingClientRect();
            land = {
                x: b.left + b.width / 2 - (a.left + a.width / 2),
                y: b.top + b.height / 2 - (a.top + a.height / 2),
                scale: b.height / a.height,
            };
        }

        tl = gsap.timeline({ onComplete: finish });
        tl.fromTo(
            '[data-intro-line]',
            { drawSVG: '0%', opacity: 1 },
            {
                drawSVG: '100%',
                opacity: 1,
                duration: 0.62,
                stagger: 0.09,
                ease: gsapEase.inOut,
            },
            0.1,
        )
            .to('[data-intro-frame]', { opacity: 0, duration: 0.25 }, 0.8)
            // the box opens along the spine: each half hinges on its outer edge
            .to(
                halves,
                {
                    rotationY: (_i: number, el: HTMLElement) =>
                        physicalLeft(el) ? 78 : -78,
                    xPercent: (_i: number, el: HTMLElement) =>
                        physicalLeft(el) ? -18 : 18,
                    duration: 0.45,
                    ease: gsapEase.inOut,
                },
                0.85,
            )
            // …and parts into the Two Boxes
            .to(halves, { opacity: 0, duration: 0.25, ease: 'none' }, 1.05)
            .to(
                '[data-intro-mono]',
                {
                    x: land.x,
                    y: land.y,
                    scale: land.scale,
                    duration: 0.45,
                    ease: gsapEase.inOut,
                },
                0.85,
            )
            .to('[data-intro-mono]', { opacity: 0, duration: 0.15 }, 1.3)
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
