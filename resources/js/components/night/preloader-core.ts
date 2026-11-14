// S0 — the filament draw itself, shared by the main-thread fallback and the worker
// (round 4b). Pure WebGL2 + numbers: no DOM, so it runs in an OffscreenCanvas worker.
import filamentFrag from './shaders/filament.frag.glsl?raw';
import filamentVert from './shaders/filament.vert.glsl?raw';

export const WEIGHTS = { chunk: 0.45, fonts: 0.1, frame: 0.45 } as const;
export type Task = keyof typeof WEIGHTS;
const MIN_DRAW_MS = 1100;
const STAMP_MS = 300;
// owner, P01d close: no extra hold after the stamp (the drawn monogram read as a pause)
const HOLD_MS = 0;
/** owner, P01d close: between the real steps the head creeps on (0.12 per s), never past
 *  halfway to the end, so it never stops dead while a step loads */
const CREEP_PER_MS = 0.00012;

export type PreloadData = {
    particles: number;
    halo: boolean;
    pos: Float32Array;
    s: Float32Array;
    jitter: Float32Array;
    colours: {
        hot: [number, number, number];
        foil: [number, number, number];
        cool: [number, number, number];
    };
    viewBox: [number, number];
};

export type Size = { w: number; h: number; dpr: number };

export type Draw = {
    done: (task: Task) => void;
    skip: () => void;
    resize: (size: Size) => void;
    destroy: () => void;
};

function compile(
    gl: WebGL2RenderingContext,
    type: number,
    src: string,
): WebGLShader {
    const sh = gl.createShader(type);
    if (!sh) {
        throw new Error('shader');
    }
    gl.shaderSource(sh, src);
    gl.compileShader(sh);

    return sh;
}

/** returns null when WebGL2 is unavailable (the caller then reports "drawn" at once) */
export function runDraw(
    canvas: HTMLCanvasElement | OffscreenCanvas,
    data: PreloadData,
    initial: Size,
    raf: (cb: (now: number) => void) => number,
    cancel: (id: number) => void,
    onDrawn: () => void,
): Draw | null {
    const gl = canvas.getContext('webgl2', {
        premultipliedAlpha: true,
        alpha: true,
        antialias: false,
    }) as WebGL2RenderingContext | null;
    if (!gl) {
        return null;
    }
    const { particles, halo } = data;
    let size = initial;
    const loaded = new Set<Task>();
    let real = 0;
    let shown = 0;
    let skipped = false;
    let id = 0;
    let drawnAt = 0;
    let creep = 0;
    let last = performance.now();
    const started = last;

    const program = gl.createProgram();
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, filamentVert));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, filamentFrag));
    gl.linkProgram(program);
    gl.useProgram(program);
    const attr = (name: string, values: Float32Array, n: number) => {
        const loc = gl.getAttribLocation(program, name);
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, values, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0);
    };
    attr('aPos', data.pos, 2);
    attr('aS', data.s, 1);
    attr('aJitter', data.jitter, 2);
    const u = (name: string) => gl.getUniformLocation(program, name);
    gl.uniform3fv(u('uHot'), data.colours.hot);
    gl.uniform3fv(u('uFoil'), data.colours.foil);
    gl.uniform3fv(u('uCool'), data.colours.cool);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    const [vbW, vbH] = data.viewBox;

    const frame = (now: number) => {
        const { w, h, dpr } = size;
        if (canvas.width !== Math.round(w * dpr)) {
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
        }
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);

        // P chases R, damped, and no faster than the minimum draw
        const elapsed = now - started;
        const cap = Math.min(1, elapsed / MIN_DRAW_MS);
        const dt = Math.min(100, now - last);
        last = now;
        creep = Math.min(
            Math.max(creep, real) + dt * CREEP_PER_MS,
            real + (1 - real) * 0.5,
        );
        const target = skipped ? real : Math.min(real < 1 ? creep : 1, cap);
        shown += (target - shown) * (1 - Math.exp(-16.7 / 160));
        if (target - shown < 0.002) {
            shown = target;
        }
        if (shown >= 0.999 && !drawnAt) {
            drawnAt = now;
        }
        // stamp: the scatter tightens and the halo shrinks, then a short hold
        const stamp = drawnAt ? Math.min(1, (now - drawnAt) / STAMP_MS) : 0;
        const ease = 1 - (1 - stamp) ** 3;

        // the monogram box: height min(28vh, 40vw), centred (matches the 3D stamp's framing)
        const boxH = Math.min(0.28 * h, (0.4 * w * vbH) / vbW);
        const sy = ((boxH / h) * 2) / vbH;
        const sx = sy * (h / w);
        gl.uniform2f(u('uScale'), sx, -sy);
        gl.uniform2f(u('uOffset'), (-vbW / 2) * sx, (vbH / 2) * sy);
        gl.uniform1f(u('uScatter'), 0.02 * (1 - ease) * (vbH / 40) * 0.5);
        gl.uniform1f(u('uP'), shown * 1.0001);
        if (halo) {
            gl.uniform1f(u('uSize'), (18 - 6 * ease) * dpr);
            gl.uniform1f(u('uAlpha'), 0.12);
            gl.drawArrays(gl.POINTS, 0, particles);
        }
        gl.uniform1f(u('uSize'), 4 * dpr);
        gl.uniform1f(u('uAlpha'), 1);
        gl.drawArrays(gl.POINTS, 0, particles);

        if (drawnAt && now - drawnAt > STAMP_MS + HOLD_MS) {
            onDrawn();

            return;
        }
        id = raf(frame);
    };
    id = raf(frame);

    return {
        done: (task) => {
            if (!loaded.has(task)) {
                loaded.add(task);
                real += WEIGHTS[task];
            }
        },
        skip: () => {
            skipped = true;
        },
        resize: (next) => {
            size = next;
        },
        destroy: () => {
            cancel(id);
            gl.getExtension('WEBGL_lose_context')?.loseContext();
        },
    };
}
