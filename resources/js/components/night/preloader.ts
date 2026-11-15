// S0 — the monogram drawn by light (STORYBOARD v3). A tiny raw-WebGL2 module (no three),
// so it can draw while the 3D chunk is still loading. Its progress P follows the REAL
// progress R (3D chunk, fonts, first complete 3D frame), damped (τ 160 ms) and never
// faster than a 1 100 ms draw; if R stalls the head holds still.
// Round 4b: the draw runs in an OffscreenCanvas worker where the browser allows it (Chrome,
// Safari 16.4+, Firefox 105+), so the 3D mount and shader compile on the main thread never
// freeze it; otherwise it runs here as before.
import { monogram } from '@/components/brand/logo-paths';
import { runDraw, WEIGHTS } from './preloader-core';
import type { PreloadData, Size, Task } from './preloader-core';

export { WEIGHTS };

export type Preloader = {
    /** report a loading task as done (weights sum to 1) */
    done: (task: Task) => void;
    /** jump P to R (any input) */
    skip: () => void;
    destroy: () => void;
};

function tokenRgb(name: string): [number, number, number] {
    const hex = getComputedStyle(document.documentElement)
        .getPropertyValue(name)
        .trim();
    const n = parseInt(hex.slice(1), 16);

    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Points along the monogram's outline, evenly by arc length, in its viewBox units. */
function preloadData(particles: number, halo: boolean): PreloadData {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    svg.setAttribute('d', monogram.d);
    const total = svg.getTotalLength();
    const pos = new Float32Array(particles * 2);
    const s = new Float32Array(particles);
    const jitter = new Float32Array(particles * 2);
    for (let i = 0; i < particles; i++) {
        const t = i / (particles - 1);
        const p = svg.getPointAtLength(t * total);
        pos[i * 2] = p.x;
        pos[i * 2 + 1] = p.y;
        s[i] = t;
        const a = Math.sin(i * 12.9898) * 43758.5453;
        const r = a - Math.floor(a);
        jitter[i * 2] = Math.cos(r * Math.PI * 2) * 40;
        jitter[i * 2 + 1] = Math.sin(r * Math.PI * 2) * 40;
    }
    const [vbW, vbH] = monogram.viewBox.split(' ').slice(2).map(Number);

    return {
        particles,
        halo,
        pos,
        s,
        jitter,
        colours: {
            hot: tokenRgb('--foil-300'),
            foil: tokenRgb('--foil-500'),
            cool: tokenRgb('--foil-shadow'),
        },
        viewBox: [vbW, vbH],
    };
}

function sizeOf(canvas: HTMLCanvasElement): Size {
    return {
        w: canvas.clientWidth,
        h: canvas.clientHeight,
        dpr: Math.min(window.devicePixelRatio, 2),
    };
}

function workerCapable(canvas: HTMLCanvasElement): boolean {
    return (
        typeof Worker !== 'undefined' &&
        'transferControlToOffscreen' in canvas &&
        typeof OffscreenCanvas !== 'undefined'
    );
}

export function startPreloader(
    canvas: HTMLCanvasElement,
    {
        particles,
        halo,
        onDrawn,
    }: { particles: number; halo: boolean; onDrawn: () => void },
): Preloader {
    const data = preloadData(particles, halo);
    let drawn = false;
    const finish = () => {
        if (!drawn) {
            drawn = true;
            onDrawn();
        }
    };

    let capable = false;
    try {
        capable = workerCapable(canvas);
    } catch {
        capable = false;
    }
    let worker: Worker | null = null;
    if (capable) {
        try {
            worker = new Worker(
                new URL('./preloader.worker.ts', import.meta.url),
                { type: 'module' },
            );
        } catch {
            // a cross-origin worker URL (the Vite dev server on another port) or a blocked
            // worker: the filaments draw on the main thread instead
            worker = null;
        }
    }
    if (worker) {
        const offscreen = canvas.transferControlToOffscreen();
        worker.onmessage = (e: MessageEvent<{ type: string }>) => {
            if (e.data.type === 'drawn') {
                finish();
            }
        };
        worker.postMessage(
            { type: 'init', canvas: offscreen, data, size: sizeOf(canvas) },
            [offscreen],
        );
        const onResize = () =>
            worker.postMessage({ type: 'resize', size: sizeOf(canvas) });
        window.addEventListener('resize', onResize);

        return {
            done: (task) => worker.postMessage({ type: 'done', task }),
            skip: () => worker.postMessage({ type: 'skip' }),
            destroy: () => {
                window.removeEventListener('resize', onResize);
                worker.postMessage({ type: 'destroy' });
            },
        };
    }

    const draw = runDraw(
        canvas,
        data,
        sizeOf(canvas),
        (cb) => requestAnimationFrame(cb),
        (id) => cancelAnimationFrame(id),
        finish,
    );
    if (!draw) {
        return {
            done: () => undefined,
            skip: finish,
            destroy: () => undefined,
        };
    }
    const onResize = () => draw.resize(sizeOf(canvas));
    window.addEventListener('resize', onResize);

    return {
        done: draw.done,
        skip: draw.skip,
        destroy: () => {
            window.removeEventListener('resize', onResize);
            draw.destroy();
        },
    };
}
