// The S1 film's clock and its DOM half (STORYBOARD v2): one GSAP timeline advances
// `store.film` linearly (the canvas reads every shot from it) and reveals the headline
// word by word in reading order. Any input skips to the end state in 400 ms.
// Client-only, loaded with import().
import { gsap } from 'gsap';
import { FILM_CUES, FILM_SECONDS } from './film';
import type { NightStore } from './store';

const HIDDEN = 'inset(-0.4em -0.1em calc(100% + 0.45em) -0.1em)';
const SHOWN = 'inset(-0.4em -0.1em -0.45em -0.1em)';
const SKIP_SECONDS = 0.4;

export type Film = {
    skip: () => void;
    kill: () => void;
    /** paused films (frame strips): jump to film time `t` (seconds) */
    seek: (t: number) => void;
};

/** Lock each word's box to its final-weight width, so the weight settle never shifts layout. */
function lockWidths(words: HTMLElement[], finalWeight: number) {
    for (const w of words) {
        w.style.fontWeight = String(finalWeight);
    }
    const widths = words.map((w) => w.getBoundingClientRect().width);
    words.forEach((w, i) => {
        w.style.width = `${widths[i]}px`;
    });
}

export function playFilm(
    root: HTMLElement,
    store: NightStore,
    {
        startAt = 0,
        onDone,
        paused = false,
        text = true,
    }: {
        startAt?: number;
        onDone?: () => void;
        paused?: boolean;
        /** reveal the headline word by word (first visit, under the cover); repeat visits keep it */
        text?: boolean;
    } = {},
): Film {
    const words = text
        ? Array.from(root.querySelectorAll<HTMLElement>('[data-night-word]'))
        : [];
    const cues = text
        ? Array.from(root.querySelectorAll<HTMLElement>('[data-night-cue]'))
        : [];
    lockWidths(words, 560);
    gsap.set([...words, ...cues], { clipPath: HIDDEN });
    gsap.set(words, { y: '0.35em', fontWeight: 300, opacity: 0 });
    gsap.set(cues, { y: 8 });
    // the inline styles hold the masks now: the CSS pre-paint state and its failsafe can go
    document.documentElement.dataset.night = 'playing';

    store.phase = 'unbox';
    store.film = startAt;
    store.wake();

    const tl = gsap.timeline({
        onComplete: () => {
            store.phase = 'worlds';
            store.wake();
            gsap.set([...words, ...cues], { clearProps: 'clipPath,transform' });
            onDone?.();
        },
    });
    tl.to(
        store,
        {
            film: FILM_SECONDS,
            duration: FILM_SECONDS - startAt,
            ease: 'none',
            onUpdate: () => store.wake(),
        },
        0,
    );
    const at = (cue: number) => Math.max(0, cue - startAt);
    tl.to(
        words,
        {
            y: 0,
            duration: 0.7,
            ease: 'power3.out',
            stagger: 0.11,
        },
        at(FILM_CUES.headline),
    );
    // the mask opens faster than the word rises (0.6 of it): dots and tails are never mid-cut
    tl.to(
        words,
        { clipPath: SHOWN, duration: 0.42, ease: 'power2.out', stagger: 0.11 },
        at(FILM_CUES.headline),
    );
    // marks (shadda, dots) sit above the letter bodies: fade in so they never show alone
    tl.to(
        words,
        { opacity: 1, duration: 0.18, ease: 'none', stagger: 0.11 },
        at(FILM_CUES.headline),
    );
    tl.to(
        words,
        {
            fontWeight: 560,
            duration: 0.6,
            ease: 'power2.out',
            stagger: 0.11,
        },
        at(FILM_CUES.headline),
    );
    tl.to(
        cues,
        {
            clipPath: SHOWN,
            y: 0,
            duration: 0.32,
            ease: 'power2.out',
            stagger: 0.08,
        },
        at(FILM_CUES.ctas),
    );

    if (paused) {
        tl.pause();
    }

    const skip = () => {
        const left = tl.duration() - tl.time();
        if (left > SKIP_SECONDS) {
            tl.timeScale(left / SKIP_SECONDS);
        }
    };
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
    if (!paused) {
        for (const e of events) {
            window.addEventListener(e, skip, { once: true, passive: true });
        }
    }

    return {
        skip,
        kill: () => {
            for (const e of events) {
                window.removeEventListener(e, skip);
            }
            tl.kill();
        },
        seek: (t: number) => {
            tl.seek(Math.max(0, t - startAt), false);
            store.phase = t >= FILM_SECONDS ? 'worlds' : 'unbox';
            store.wake();
        },
    };
}
