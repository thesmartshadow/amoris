// The scroll story (DESIGN §10, moment 3) — ScrollTrigger, no pins, no scroll-jacking.
// Loaded with import() after first paint and only when motion is allowed; content is
// fully visible without it (nothing is hidden by CSS).
//   [data-spine-progress]  the spine line grows with page progress (scaleY, scrubbed)
//   [data-dieline]         section-opener dieline marks draw once (DrawSVG)
//   [data-index]           the opener's index fades up with its marks
//   [data-reveal-row]      product rows: children enter with a short stagger, once
//   [data-pour]            the ombré pours into the section from the top (clip-path, scrubbed)
import { gsap } from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { dur, gsapEase } from '@/lib/motion/tokens';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

export function playScrollStory(root: HTMLElement): () => void {
    const ctx = gsap.context(() => {
        const progress = root.querySelector('[data-spine-progress]');
        if (progress) {
            gsap.fromTo(
                progress,
                { scaleY: 0 },
                {
                    scaleY: 1,
                    ease: 'none',
                    scrollTrigger: {
                        trigger: document.documentElement,
                        start: 'top top',
                        end: 'bottom bottom',
                        scrub: 0.3,
                    },
                },
            );
        }

        gsap.utils.toArray<HTMLElement>('[data-opener]').forEach((opener) => {
            if (ScrollTrigger.isInViewport(opener, 0.2)) {
                return; // already on screen at load: stays as rendered
            }
            const tl = gsap.timeline({
                scrollTrigger: {
                    trigger: opener,
                    start: 'top 82%',
                    once: true,
                },
            });
            tl.fromTo(
                opener.querySelectorAll('[data-dieline]'),
                { drawSVG: '0%' },
                {
                    drawSVG: '100%',
                    duration: dur[4],
                    ease: gsapEase.inOut,
                    stagger: 0.08,
                },
            ).fromTo(
                opener.querySelectorAll('[data-index]'),
                { autoAlpha: 0, y: 8 },
                { autoAlpha: 1, y: 0, duration: dur[2], ease: gsapEase.out },
                0.2,
            );
        });

        gsap.utils.toArray<HTMLElement>('[data-reveal-row]').forEach((row) => {
            const items = [...row.children].filter(
                (el) => !ScrollTrigger.isInViewport(el, 0.1),
            );
            if (!items.length) {
                return;
            }
            gsap.set(items, { autoAlpha: 0, y: 12 });
            ScrollTrigger.batch(items, {
                start: 'top 90%',
                once: true,
                onEnter: (batch) =>
                    gsap.to(batch, {
                        autoAlpha: 1,
                        y: 0,
                        duration: dur[3],
                        ease: gsapEase.out,
                        stagger: 0.07,
                        overwrite: true,
                    }),
            });
        });

        gsap.utils.toArray<HTMLElement>('[data-pour]').forEach((layer) => {
            gsap.fromTo(
                layer,
                { clipPath: 'inset(0% 0% 100% 0%)' },
                {
                    clipPath: 'inset(0% 0% 0% 0%)',
                    ease: 'none',
                    scrollTrigger: {
                        trigger: layer.parentElement ?? layer,
                        start: 'top 85%',
                        end: 'top 20%',
                        scrub: 0.4,
                    },
                },
            );
        });
    }, root);

    // fonts and late images move trigger positions
    void document.fonts.ready.then(() => ScrollTrigger.refresh());

    return () => ctx.revert();
}
