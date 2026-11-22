// P08: start-up work split into tasks of its own, without waiting for idle periods.
//   nextTask(): the next macrotask (scheduler.yield where the browser has it: the continuation
//               runs before other queued work; else a MessageChannel message — no 4 ms clamp)
//   afterFrame(): right after the next frame is produced, so one job per frame keeps animations
//               (the S0 cover, the film) drawing while the job runs in the frame's free time;
//               after 50 ms at the latest when frames are far apart (a starved device).
// requestIdleCallback waits for an idle period, which a page animating every frame rarely has:
// P04's idle-gated start-up spent most of its time waiting (P08 trace: ~65 % of mount → ready).

type SchedulerYield = { yield?: () => Promise<void> };

export function nextTask(): Promise<void> {
    const scheduler = (globalThis as { scheduler?: SchedulerYield }).scheduler;
    if (typeof scheduler?.yield === 'function') {
        return scheduler.yield();
    }

    return new Promise((resolve) => {
        const channel = new MessageChannel();
        channel.port1.onmessage = () => {
            channel.port1.close();
            resolve();
        };
        channel.port2.postMessage(null);
    });
}

/** a starved page (frames far apart) still moves on: like the idle callbacks' timeout */
const FRAME_FALLBACK_MS = 50;

export function afterFrame(): Promise<void> {
    if (typeof requestAnimationFrame !== 'function' || document.hidden) {
        return nextTask();
    }

    return new Promise((resolve) => {
        let done = false;
        const go = () => {
            if (!done) {
                done = true;
                window.clearTimeout(timer);
                cancelAnimationFrame(frame);
                resolve();
            }
        };
        const frame = requestAnimationFrame(() => void nextTask().then(go));
        const timer = window.setTimeout(go, FRAME_FALLBACK_MS);
    });
}
