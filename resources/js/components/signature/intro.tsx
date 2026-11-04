// The unboxing intro: first visit, once per session, ≤ 1.8 s, skippable by any input.
// The cover is server-rendered and shown before first paint by the inline script in
// app.blade.php (html[data-intro=pending]); the hero's copy is painted underneath
// from the first frame, so LCP never waits for the intro.
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { monogramLines } from '@/components/brand/logo-paths';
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

    return (
        <div
            ref={ref}
            aria-hidden="true"
            // failsafe: the cover hides itself after 3 s even if the timeline never runs
            className="fixed inset-0 z-50 hidden overflow-hidden [perspective:1600px] [html[data-intro=pending]_&]:block [html[data-intro=pending]_&]:animate-[intro-failsafe_0s_linear_3s_forwards]"
        >
            <div
                data-intro-half="start"
                className="absolute inset-y-0 start-0 w-1/2 [transform-origin:var(--hinge)] field-navy [--hinge:left_center] rtl:[--hinge:right_center]"
            />
            <div
                data-intro-half="end"
                className="absolute inset-y-0 end-0 w-1/2 [transform-origin:var(--hinge)] field-navy [--hinge:right_center] rtl:[--hinge:left_center]"
            />
            {/* the box's fold, then the monogram drawn in foil */}
            <span
                data-intro-frame=""
                className="absolute inset-y-0 start-1/2 w-px bg-foil-500/60"
            />
            <svg
                data-intro-mono=""
                viewBox={monogramLines.viewBox}
                fill="none"
                stroke="currentColor"
                strokeWidth={monogramLines.strokeWidth}
                className="absolute inset-0 m-auto h-28 w-auto overflow-visible text-foil-500 lg:h-36"
            >
                {monogramLines.paths.map((d) => (
                    <path
                        key={d}
                        d={d}
                        data-intro-line=""
                        className="opacity-0"
                    />
                ))}
            </svg>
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
