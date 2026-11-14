// The unboxing intro: first visit, once per session, ≤ 1.8 s, skippable by any input.
// The cover is server-rendered and shown before first paint by the inline script in
// app.blade.php (html[data-intro=pending]); the hero's copy is painted underneath
// from the first frame, so LCP never waits for the intro.
import { useEffect, useRef, useSyncExternalStore } from 'react';
import {
    lockup,
    monogramLines,
    wordmarkFragrance,
} from '@/components/brand/logo-paths';
import { useT } from '@/lib/i18n';
import type { HeroStore } from './hero-state';
import { useExperienceHydrated, useMotionSafe } from '@/lib/motion/experience';

export const INTRO_SEEN_KEY = 'amoris.intro.seen';

function markSeen() {
    try {
        window.sessionStorage.setItem(INTRO_SEEN_KEY, '1');
    } catch {
        // storage blocked: the intro may play again next visit, which is harmless
    }
}

export function Intro({
    hero,
    rtl,
    replay = 0,
}: {
    /** the hero hands over its state here once mounted; the cover stays up until then */
    hero: HeroStore;
    rtl: boolean;
    /** bump to play again (lab dev panel) */
    replay?: number;
}) {
    const t = useT();
    const ref = useRef<HTMLDivElement>(null);
    const heroState = useSyncExternalStore(
        hero.subscribe,
        hero.get,
        () => null,
    );
    const ready = heroState !== null;
    const { allowIntro } = useMotionSafe();
    const hydrated = useExperienceHydrated();

    useEffect(() => {
        const html = document.documentElement;
        if (replay > 0 && allowIntro) {
            html.dataset.intro = 'pending';
        }
        if (!hydrated || !ready) {
            return;
        }
        if (html.dataset.intro !== 'pending' || !allowIntro || !ref.current) {
            delete html.dataset.intro;

            return;
        }
        const root = ref.current;
        let stop: (() => void) | null = null;
        let cancelled = false;
        markSeen();
        const done = () => {
            delete html.dataset.intro;
        };
        const load = import.meta.env.SSR
            ? Promise.reject(new Error('client only'))
            : import('./intro-timeline');
        load.then(
            ({ playIntro }) => {
                if (!cancelled) {
                    stop = playIntro(root, {
                        rtl,
                        rise: hero.get()?.rise,
                        onDone: done,
                    });
                }
            },
            // the chunk failed: never leave the cover up
            done,
        );

        return () => {
            cancelled = true;
            stop?.();
        };
    }, [allowIntro, hydrated, ready, replay, rtl, hero]);

    // the start flap is the box's front face (framed lockup), the end flap its side
    // (AMORIS ·FRAGRANCE·); the spine between them is the fold with its tuck slots
    const face =
        'absolute inset-y-0 grid w-1/2 place-items-center overflow-hidden field-navy will-change-transform';

    return (
        <div
            ref={ref}
            aria-hidden="true"
            // failsafe: the cover hides itself after 3 s even if the timeline never runs
            className="fixed inset-0 z-50 hidden overflow-hidden [html[data-intro=pending]_&]:block [html[data-intro=pending]_&]:animate-[intro-failsafe_0s_linear_3s_forwards]"
        >
            <div data-intro-half="start" className={`${face} start-0`}>
                <svg
                    viewBox={lockup.viewBox}
                    className="h-auto w-[min(62%,18rem)] overflow-visible text-foil-500"
                >
                    {/* drawn first: the frame and the monogram's centrelines */}
                    <g
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={30}
                        strokeLinecap="square"
                    >
                        <path
                            data-intro-line=""
                            className="opacity-0"
                            d="M15 15 H1543 V2247.22 H15 Z"
                        />
                    </g>
                    <g
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={monogramLines.strokeWidth}
                        transform="translate(291.27 282)"
                    >
                        {monogramLines.paths.map((d) => (
                            <path
                                key={d}
                                d={d}
                                data-intro-line=""
                                className="opacity-0"
                            />
                        ))}
                    </g>
                    {/* …then the printed lockup (adds the wordmark) */}
                    <path
                        data-intro-lockup=""
                        d={lockup.d}
                        // default nonzero fill, like <Lockup>: evenodd cancelled the
                        // overlapping letter outlines (doubled A, notched R — critic r3)
                        fill="currentColor"
                        className="opacity-0"
                    />
                </svg>
            </div>
            <div data-intro-half="end" className={`${face} end-0`}>
                <span
                    data-intro-wine=""
                    className="absolute inset-0 field-wine [clip-path:inset(0_100%_0_0)] rtl:[clip-path:inset(0_0_0_100%)]"
                />
                <svg
                    data-intro-wordmark=""
                    viewBox={wordmarkFragrance.viewBox}
                    className="relative w-[min(72%,22rem)] text-foil-500 opacity-0"
                >
                    <path d={wordmarkFragrance.d} fill="currentColor" />
                </svg>
            </div>
            {/* the fold: ink spine, foil fold lines, tuck slots drawn before it opens */}
            <div
                data-intro-spine=""
                className="absolute inset-y-0 start-1/2 w-(--spine) -translate-x-1/2 border-x border-foil-500/60 bg-ink-900 rtl:translate-x-1/2"
            >
                <svg
                    viewBox="0 0 100 1000"
                    preserveAspectRatio="none"
                    className="absolute inset-0 size-full text-line-on-field"
                >
                    {[140, 820].map((y) => (
                        <path
                            key={y}
                            data-intro-slot=""
                            d={`M18 ${y} H82 V${y + 50} H18 Z`}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={1}
                            vectorEffect="non-scaling-stroke"
                            className="opacity-0"
                        />
                    ))}
                </svg>
            </div>
            <button
                type="button"
                tabIndex={-1}
                className="absolute end-4 bottom-4 min-h-11 px-4 text-sm text-ivory-100 underline-offset-4 hover:underline"
            >
                {t('store.intro.skip')}
            </button>
        </div>
    );
}
