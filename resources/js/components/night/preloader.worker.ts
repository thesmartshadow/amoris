// S0 in a worker (round 4b, director: the draw froze for ~400 ms twice while the main
// thread mounted and compiled the 3D scene). The OffscreenCanvas renders here, so
// main-thread tasks can no longer stall the filaments.
import { runDraw } from './preloader-core';
import type { Draw, PreloadData, Size, Task } from './preloader-core';

type Message =
    | { type: 'init'; canvas: OffscreenCanvas; data: PreloadData; size: Size }
    | { type: 'done'; task: Task }
    | { type: 'skip' }
    | { type: 'resize'; size: Size }
    | { type: 'destroy' };

/** the slice of the dedicated-worker scope used here (the app's tsconfig has no webworker lib) */
type WorkerScope = {
    onmessage: ((e: MessageEvent<Message>) => void) | null;
    postMessage: (message: unknown) => void;
    requestAnimationFrame?: (cb: (now: number) => void) => number;
    cancelAnimationFrame?: (id: number) => void;
    close: () => void;
};

const scope = self as unknown as WorkerScope;
// worker rAF (OffscreenCanvas browsers); a 60 Hz timer where it is missing
const raf = (cb: (now: number) => void): number =>
    scope.requestAnimationFrame
        ? scope.requestAnimationFrame(cb)
        : (setTimeout(() => cb(performance.now()), 16) as unknown as number);
const cancel = (id: number): void =>
    scope.cancelAnimationFrame
        ? scope.cancelAnimationFrame(id)
        : clearTimeout(id);
let draw: Draw | null = null;

scope.onmessage = (e) => {
    const m = e.data;
    if (m.type === 'init') {
        draw = runDraw(m.canvas, m.data, m.size, raf, cancel, () =>
            scope.postMessage({ type: 'drawn' }),
        );
        if (!draw) {
            scope.postMessage({ type: 'drawn' });
        }

        return;
    }
    if (m.type === 'done') {
        draw?.done(m.task);
    } else if (m.type === 'skip') {
        draw?.skip();
    } else if (m.type === 'resize') {
        draw?.resize(m.size);
    } else {
        draw?.destroy();
        scope.close();
    }
};
