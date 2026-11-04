// S0 — the monogram drawn by light (STORYBOARD v3). A tiny raw-WebGL2 module (no three),
// so it can draw while the 3D chunk is still loading. Its progress P follows the REAL
// progress R (3D chunk, fonts, first complete 3D frame), damped (τ 160 ms) and never
// faster than a 1 100 ms draw; if R stalls the head holds still.
import { monogram } from '@/components/brand/logo-paths';
import filamentFrag from './shaders/filament.frag.glsl?raw';
import filamentVert from './shaders/filament.vert.glsl?raw';

export type Preloader = {
    /** report a loading task as done (weights sum to 1) */
    done: (task: keyof typeof WEIGHTS) => void;
    /** jump P to R (any input) */
    skip: () => void;
    destroy: () => void;
};

export const WEIGHTS = { chunk: 0.45, fonts: 0.1, frame: 0.45 } as const;
const MIN_DRAW_MS = 1100;
const STAMP_MS = 300;
const HOLD_MS = 150;

function tokenRgb(name: string): [number, number, number] {
    const hex = getComputedStyle(document.documentElement)
        .getPropertyValue(name)
        .trim();
    const n = parseInt(hex.slice(1), 16);

    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Points along the monogram's outline, evenly by arc length, in its viewBox units. */
function samplePath(count: number): {
    pos: Float32Array;
    s: Float32Array;
    jitter: Float32Array;
} {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    svg.setAttribute('d', monogram.d);
    const total = svg.getTotalLength();
    const pos = new Float32Array(count * 2);
    const s = new Float32Array(count);
    const jitter = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
        const t = i / (count - 1);
        const p = svg.getPointAtLength(t * total);
        pos[i * 2] = p.x;
        pos[i * 2 + 1] = p.y;
        s[i] = t;
        const a = Math.sin(i * 12.9898) * 43758.5453;
        const r = a - Math.floor(a);
        jitter[i * 2] = Math.cos(r * Math.PI * 2) * 40;
        jitter[i * 2 + 1] = Math.sin(r * Math.PI * 2) * 40;
    }

    return { pos, s, jitter };
}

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

export function startPreloader(
    canvas: HTMLCanvasElement,
    {
        particles,
        halo,
        onDrawn,
    }: { particles: number; halo: boolean; onDrawn: () => void },
): Preloader {
    const gl = canvas.getContext('webgl2', {
        premultipliedAlpha: true,
        alpha: true,
        antialias: false,
    });
    const loaded = new Set<keyof typeof WEIGHTS>();
    let real = 0;
    let shown = 0;
    let skipped = false;
    let raf = 0;
    let drawnAt = 0;
    const started = performance.now();

    const done = (task: keyof typeof WEIGHTS) => {
        if (!loaded.has(task)) {
            loaded.add(task);
            real += WEIGHTS[task];
        }
    };
    if (!gl) {
        return { done, skip: () => onDrawn(), destroy: () => undefined };
    }

    const program = gl.createProgram();
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, filamentVert));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, filamentFrag));
    gl.linkProgram(program);
    gl.useProgram(program);
    const { pos, s, jitter } = samplePath(particles);
    const attr = (name: string, data: Float32Array, size: number) => {
        const loc = gl.getAttribLocation(program, name);
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    };
    attr('aPos', pos, 2);
    attr('aS', s, 1);
    attr('aJitter', jitter, 2);
    const u = (name: string) => gl.getUniformLocation(program, name);
    gl.uniform3fv(u('uHot'), tokenRgb('--foil-300'));
    gl.uniform3fv(u('uFoil'), tokenRgb('--foil-500'));
    gl.uniform3fv(u('uCool'), tokenRgb('--foil-shadow'));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    const [vbW, vbH] = monogram.viewBox.split(' ').slice(2).map(Number);

    const frame = (now: number) => {
        const dpr = Math.min(window.devicePixelRatio, 2);
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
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
        const target = skipped ? real : Math.min(real, cap);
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
            gl.uniform1f(u('uSize'), (18 - 12 * ease) * dpr);
            gl.uniform1f(u('uAlpha'), 0.12);
            gl.drawArrays(gl.POINTS, 0, particles);
        }
        gl.uniform1f(u('uSize'), 3 * dpr);
        gl.uniform1f(u('uAlpha'), 0.9);
        gl.drawArrays(gl.POINTS, 0, particles);

        if (drawnAt && now - drawnAt > STAMP_MS + HOLD_MS) {
            onDrawn();

            return;
        }
        raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return {
        done,
        skip: () => {
            skipped = true;
        },
        destroy: () => {
            cancelAnimationFrame(raf);
            gl.getExtension('WEBGL_lose_context')?.loseContext();
        },
    };
}
