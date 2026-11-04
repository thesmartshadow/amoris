// Round 4 phone techniques that live inside the canvas (each switchable with ?perf=):
//  'cap' — FrameScheduler: R3F runs with frameloop "never" and this scheduler advances it.
//          Frames are still only drawn on demand (invalidate), but capped: 60 fps for 2.5 s
//          after any touch / pointer / scroll / key input, 30 fps otherwise (the film, a
//          settling meniscus). Nothing runs while the tab is hidden (rAF stops).
//  'dpr' — AdaptiveDpr: DPR capped at 1.5 on phones; steps down 0.25 when continuous frames
//          miss the 60 fps budget, back up when they hold it. drei's PerformanceMonitor was
//          not used: it measures fps from the first frame of each window, so with a demand
//          frame loop every idle gap (and every capped 30 fps stretch) reads as a slow window
//          and it would always decline (decision log, round 4).
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';

const INTERACTIVE_MS = 2500;

export function FrameScheduler() {
    const set = useThree((s) => s.set);
    const get = useThree((s) => s.get);

    useEffect(() => {
        let pending = 0;
        let last = 0;
        let raf = 0;
        let lastInput = -Infinity;
        const loop = (t: number) => {
            raf = 0;
            if (pending <= 0) {
                return;
            }
            const interactive = t - lastInput < INTERACTIVE_MS;
            // 2 ms of slack: a 60 Hz rAF at 16.6 ms must not be skipped by rounding
            const min = interactive ? 1000 / 60 - 2 : 1000 / 30 - 2;
            if (t - last >= min) {
                pending -= 1;
                last = t;
                get().advance(t);
            }
            if (pending > 0 && raf === 0) {
                raf = requestAnimationFrame(loop);
            }
        };
        const invalidate = (frames = 1) => {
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
        dts: [] as number[],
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
        // a capped 30 fps stretch is a choice, not a miss: only frames under ~40 ms count
        if (s.locked || dt > GAP_MS || dt > 40) {
            return;
        }
        s.dts.push(dt);
        if (s.dts.length < WINDOW) {
            return;
        }
        const sorted = [...s.dts].sort((a, b) => a - b);
        const p75 = sorted[Math.floor(sorted.length * 0.75)];
        s.dts = [];
        if (p75 > 20 && s.dpr > min) {
            s.dpr = Math.max(min, s.dpr - 0.25);
            s.good = 0;
            s.flips += 1;
            setDpr(s.dpr);
        } else if (p75 < 17.5 && s.dpr < max) {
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
