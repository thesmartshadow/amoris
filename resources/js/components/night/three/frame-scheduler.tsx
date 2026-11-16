// Round 4 phone techniques that live inside the canvas (each switchable with ?perf=):
//  'cap' — FrameScheduler: R3F runs with frameloop "never" and this scheduler advances it.
//          Frames are still only drawn on demand (invalidate), but capped to every n-th
//          display refresh: at least 60 fps for 2.5 s after any touch / pointer / scroll /
//          key input, at least 30 fps otherwise (the film, a settling meniscus). Nothing
//          runs while the tab is hidden (rAF stops).
//  'dpr' — QualityGovernor (P04, owner: "3D first, measure live"): steps down the quality
//          ladder (DPR, glass, post, particles — quality.ts) when continuous frames miss the
//          interval the scheduler meant. drei's PerformanceMonitor is not used: it measures
//          fps from the first frame of each window, so with a demand frame loop every idle
//          gap (and every capped 30 fps stretch) reads as a slow window and it would always
//          decline (decision log, round 4).
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';

const INTERACTIVE_MS = 2500;

/** the interval the scheduler meant for the last frame (AdaptiveDpr judges against it);
 *  0 = uncapped (demand loop: one frame per refresh while something animates) */
export const schedule = {
    expected: 0,
    /** the capped scheduler drives the frames (continuity is known exactly) */
    capped: false,
    /** this frame is the first after idle (not a continuation of an animation) */
    first: true,
};

export function FrameScheduler({
    fullRate = () => false,
}: {
    /** P04 (owner: the intro at 60 fps): while this is true (the film, the pour) the target is
     *  60 fps as during input — the governor steps quality down if real frames miss it */
    fullRate?: () => boolean;
}) {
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
        let firstNext = true;
        schedule.capped = true;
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
                t - lastInput < INTERACTIVE_MS || fullRate()
                    ? 1000 / 60
                    : 1000 / 30;
            // draw every n-th refresh, n chosen so the rate never drops BELOW the target:
            // 60 Hz → 1 / 2, 75 Hz → 1 / 2, 90 Hz → 1 / 3, 120 Hz → 2 / 4, 144 Hz → 2 / 4.
            // (A fixed minimum interval skipped every other 75 Hz refresh: 60 → 37.5 fps.)
            const every = Math.max(1, Math.floor(target / period + 0.05));
            if (ticks >= every) {
                ticks = 0;
                pending -= 1;
                schedule.expected = every * period;
                schedule.first = firstNext;
                firstNext = false;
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
                firstNext = true;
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
            schedule.capped = false;
            schedule.first = true;
        };
    }, [set, get, fullRate]);

    return null;
}

const WINDOW = 45;
/** a single frame longer than this is a stall (tab switch, GC), not a rate */
const STALL_MS = 2000;
/** after mounting or a step, frames are ignored while programs link and buffers resize:
 *  this many frames or this long, whichever comes first */
const SETTLE_FRAMES = 30;
const SETTLE_MS = 1000;
/** a p75 this far over the target skips a rung (a device that is far too slow gets there
 *  within the first seconds, still one step at a time on screen) */
const SEVERE = 3;
/** p75 frame time over the intended interval that counts as missing the target */
const SLOW = 1.25;
/** early on one slow window steps down; later two in a row (a pour or a scene switch can
 *  hitch once without the device being too slow) */
const EARLY_MS = 8000;

/**
 * The live quality governor (owner decision, 2026-11-16). It measures RENDERED frames only
 * (continuous runs; idle gaps of the demand loop are not slowness) against the interval the
 * scheduler meant (a capped 30 fps film frame of 33 ms is on time) and asks the stage to step
 * one rung down the quality ladder when the p75 of a window misses it. It never steps up: a
 * device that was too slow once stays where it is for the visit (no flip-flopping, thermals).
 */
export function QualityGovernor({
    level,
    onSlow,
}: {
    /** the current rung: a change resets the measurement */
    level: number;
    /** `rungs`: 1, or 2 when the window missed by SEVERE or more */
    onSlow: (ratio: number, rungs: number) => void;
}) {
    const get = useThree((st) => st.get);
    const state = useRef({
        last: 0,
        ratios: [] as number[],
        skip: SETTLE_FRAMES,
        settleUntil: 0,
        bad: 0,
        startedAt: 0,
        /** the previous frame asked for this one (demand loop) */
        continued: false,
    });

    useEffect(() => {
        const s = state.current;
        s.ratios = [];
        s.skip = SETTLE_FRAMES;
        s.settleUntil = performance.now() + SETTLE_MS;
        s.bad = 0;
        if (s.startedAt === 0) {
            s.startedAt = performance.now();
        }
    }, [level]);

    // Continuity comes from the frame loop, never from the gap length: a device slow enough
    // to need help renders frames far apart, and those must count. Capped: the scheduler
    // flags the first frame after idle. Demand loop: the frame before requested this one.
    useFrame(() => {
        state.current.continued = get().internal.frames >= 2;
    }, 1000);

    useFrame(() => {
        const s = state.current;
        const now = performance.now();
        const dt = now - s.last;
        s.last = now;
        const continued = schedule.capped ? !schedule.first : s.continued;
        if (!continued || dt > STALL_MS) {
            return;
        }
        if (s.skip > 0 && now < s.settleUntil) {
            s.skip -= 1;

            return;
        }
        s.skip = 0;
        const expected = schedule.expected || 1000 / 60;
        s.ratios.push(dt / expected);
        // a slow device fills a window slowly: judge it on fewer frames
        const enough =
            s.ratios.length >= WINDOW ||
            (s.ratios.length >= 12 && dt > expected * 2);
        if (!enough) {
            return;
        }
        const sorted = [...s.ratios].sort((a, b) => a - b);
        const p75 = sorted[Math.floor(sorted.length * 0.75)];
        s.ratios = [];
        if (p75 <= SLOW) {
            s.bad = 0;

            return;
        }
        s.bad += 1;
        const early = now - s.startedAt < EARLY_MS;
        if (early || s.bad >= 2) {
            s.bad = 0;
            onSlow(Math.round(p75 * 100) / 100, p75 >= SEVERE ? 2 : 1);
        }
    });

    return null;
}
