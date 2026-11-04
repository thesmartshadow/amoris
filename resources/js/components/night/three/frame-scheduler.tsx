// Round 4 phone techniques that live inside the canvas (each switchable with ?perf=):
//  'cap' — FrameScheduler: R3F runs with frameloop "never" and this scheduler advances it.
//          Frames are still only drawn on demand (invalidate), but capped to every n-th
//          display refresh: at least 60 fps for 2.5 s after any touch / pointer / scroll /
//          key input, at least 30 fps otherwise (the film, a settling meniscus). Nothing
//          runs while the tab is hidden (rAF stops).
//  'dpr' — AdaptiveDpr: DPR capped at 1.5 on phones; steps down 0.25 when continuous frames
//          run 20 % over the interval the scheduler meant, back up when they hold it. drei's PerformanceMonitor was
//          not used: it measures fps from the first frame of each window, so with a demand
//          frame loop every idle gap (and every capped 30 fps stretch) reads as a slow window
//          and it would always decline (decision log, round 4).
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';

const INTERACTIVE_MS = 2500;

/** the interval the scheduler meant for the last frame (AdaptiveDpr judges against it);
 *  0 = uncapped (demand loop: one frame per refresh while something animates) */
export const schedule = { expected: 0 };

export function FrameScheduler() {
    const set = useThree((s) => s.set);
    const get = useThree((s) => s.get);

    useEffect(() => {
        let pending = 0;
        let raf = 0;
        let lastInput = -Infinity;
        // the display's refresh period, measured on consecutive rAFs (EMA)
        let period = 1000 / 60;
        let lastTick = 0;
        let ticks = 0;
        let advancing = false;
        const loop = (t: number) => {
            raf = 0;
            const dt = t - lastTick;
            lastTick = t;
            if (dt > 4 && dt < 50) {
                period += (dt - period) * 0.1;
            }
            if (pending <= 0) {
                return;
            }
            ticks += 1;
            const target =
                t - lastInput < INTERACTIVE_MS ? 1000 / 60 : 1000 / 30;
            // draw every n-th refresh, n chosen so the rate never drops BELOW the target:
            // 60 Hz → 1 / 2, 75 Hz → 1 / 2, 90 Hz → 1 / 3, 120 Hz → 2 / 4, 144 Hz → 2 / 4.
            // (A fixed minimum interval skipped every other 75 Hz refresh: 60 → 37.5 fps.)
            const every = Math.max(1, Math.floor(target / period + 0.05));
            if (ticks >= every) {
                ticks = 0;
                pending -= 1;
                schedule.expected = every * period;
                // the scene re-invalidates from inside its own frame: that is a continuation,
                // not a first frame after idle
                advancing = true;
                get().advance(t);
                advancing = false;
            }
            if (pending > 0 && raf === 0) {
                raf = requestAnimationFrame(loop);
            }
        };
        const invalidate = (frames = 1) => {
            if (pending <= 0 && !advancing) {
                // first frame after idle: draw on the next refresh
                ticks = Number.MAX_SAFE_INTEGER;
            }
            pending = Math.min(60, Math.max(pending, frames));
            if (raf === 0) {
                raf = requestAnimationFrame(loop);
            }
        };
        const input = () => {
            lastInput = performance.now();
        };
        const events = [
            'pointerdown',
            'pointermove',
            'touchstart',
            'touchmove',
            'wheel',
            'scroll',
            'keydown',
        ] as const;
        for (const e of events) {
            window.addEventListener(e, input, { passive: true, capture: true });
        }
        // a resize never invalidates under frameloop "never": do it here
        const resize = () => invalidate(2);
        window.addEventListener('resize', resize);
        const previous = get().invalidate;
        set({ invalidate });
        invalidate(2);

        return () => {
            cancelAnimationFrame(raf);
            for (const e of events) {
                window.removeEventListener(e, input, { capture: true });
            }
            window.removeEventListener('resize', resize);
            set({ invalidate: previous });
            schedule.expected = 0;
        };
    }, [set, get]);

    return null;
}

/** continuous frames (closer than this) are measured; anything further apart is idle */
const GAP_MS = 100;
const WINDOW = 45;

export function AdaptiveDpr({ max, min = 1 }: { max: number; min?: number }) {
    const setDpr = useThree((s) => s.setDpr);
    const state = useRef({
        dpr: max,
        last: 0,
        ratios: [] as number[],
        good: 0,
        flips: 0,
        locked: false,
    });

    useEffect(() => {
        setDpr(state.current.dpr);
    }, [setDpr]);

    useFrame(() => {
        const s = state.current;
        const now = performance.now();
        const dt = now - s.last;
        s.last = now;
        if (s.locked || dt > GAP_MS) {
            return;
        }
        // judged against what was meant: a capped 30 fps frame (33 ms) is on time
        const expected = schedule.expected || 1000 / 60;
        s.ratios.push(dt / expected);
        if (s.ratios.length < WINDOW) {
            return;
        }
        const sorted = [...s.ratios].sort((a, b) => a - b);
        const p75 = sorted[Math.floor(sorted.length * 0.75)];
        s.ratios = [];
        if (p75 > 1.2 && s.dpr > min) {
            s.dpr = Math.max(min, s.dpr - 0.25);
            s.good = 0;
            s.flips += 1;
            setDpr(s.dpr);
        } else if (p75 < 1.05 && s.dpr < max) {
            // recover only after three steady windows in a row
            s.good += 1;
            if (s.good >= 3) {
                s.dpr = Math.min(max, s.dpr + 0.25);
                s.good = 0;
                s.flips += 1;
                setDpr(s.dpr);
            }
        } else {
            s.good = 0;
        }
        // flip-flopping costs more than it saves: settle where it is
        s.locked = s.flips >= 6;
    });

    return null;
}
