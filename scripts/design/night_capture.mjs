#!/usr/bin/env node
// P01d evidence capture on the REAL GPU: drives the host's headed Google Chrome
// (hardware WebGL2, never SwiftShader) with playwright-core. Run on the host, stack up.
//
//   node scripts/design/night_capture.mjs gpu
//   node scripts/design/night_capture.mjs frames <name> <from s> <to s> [--locale ar] [--size 1440x900] [--tier high]
//   node scripts/design/night_capture.mjs shot <name> <url-path-and-query> [--size 1440x900] [--wait ms]
//   node scripts/design/night_capture.mjs video <name> <script> [--locale ar] [--size 1440x900] [--tier high] [--seconds 14]
//
// frames: freezes the S1 film (?t=) and steps it every 100 ms → docs/design/videos/p01d/frames/<name>/
// video:  60 fps tab capture (getDisplayMedia + MediaRecorder, auto-accepted) of a scripted
//         journey (see JOURNEYS) → docs/design/videos/p01d/<name>.webm
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'docs/design/videos/p01d');
const BASE = process.env.NIGHT_BASE ?? 'http://localhost:8080';

const [mode, ...rest] = process.argv.slice(2);
const flag = (name, fallback) => {
    const i = rest.indexOf(`--${name}`);

    return i >= 0 ? rest[i + 1] : fallback;
};
const [w, h] = flag('size', '1440x900').split('x').map(Number);
const locale = flag('locale', 'ar');
const tier = flag('tier', 'high');
const dpr = Number(flag('dpr', '1'));
const mobile = w < 768;

async function open() {
    const browser = await chromium.launch({
        executablePath: '/usr/bin/google-chrome',
        headless: false,
        args: [
            '--ignore-gpu-blocklist',
            '--enable-gpu-rasterization',
            '--auto-accept-this-tab-capture',
            '--autoplay-policy=no-user-gesture-required',
            // a new window on Wayland counts as occluded and renders at ~37 fps without these
            '--disable-backgrounding-occluded-windows',
            '--disable-renderer-backgrounding',
            '--disable-features=CalculateNativeWinOcclusion',
            `--window-size=${w + 40},${h + 160}`,
        ],
    });
    const context = await browser.newContext({
        viewport: { width: w, height: h },
        deviceScaleFactor: dpr,
        isMobile: mobile,
        hasTouch: mobile,
        reducedMotion:
            flag('reduced', '0') === '1' ? 'reduce' : 'no-preference',
    });
    const page = await context.newPage();

    return { browser, page };
}

async function waitReady(page) {
    await page.waitForFunction(() => window.__night?.ready === true, null, {
        timeout: 30000,
    });
    await page.waitForTimeout(400);
}

async function gpu() {
    const { browser, page } = await open();
    await page.goto(`${BASE}/${locale}/design-lab/night?tier=${tier}&film=0`);
    const info = await page.evaluate(() => {
        const gl = document.createElement('canvas').getContext('webgl2');
        const ext = gl?.getExtension('WEBGL_debug_renderer_info');

        return {
            webgl2: !!gl,
            vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : null,
            renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null,
            ua: navigator.userAgent,
        };
    });
    // chrome://gpu as text (feature status + driver info)
    const gpuPage = await page.context().newPage();
    await gpuPage.goto('chrome://gpu');
    await gpuPage.waitForTimeout(1500);
    const text = await gpuPage.evaluate(() => {
        const host = document.querySelector('info-view');
        const root = host?.shadowRoot ?? document;

        return root.textContent ?? document.body.innerText;
    });
    mkdirSync(OUT, { recursive: true });
    writeFileSync(
        join(OUT, 'chrome-gpu.txt'),
        `${JSON.stringify(info, null, 2)}\n\n${text.replace(/\n{3,}/g, '\n\n')}`,
    );
    console.log(JSON.stringify(info, null, 2));
    await browser.close();
}

async function frames(name, from, to) {
    const { browser, page } = await open();
    await page.goto(
        `${BASE}/${locale}/design-lab/night?tier=${tier}&t=${from}`,
    );
    await waitReady(page);
    await page.waitForFunction(() => window.__nightFilm !== undefined, null, {
        timeout: 10000,
    });
    const dir = join(OUT, 'frames', name);
    mkdirSync(dir, { recursive: true });
    let i = 0;
    for (
        let t = Number(from);
        t <= Number(to) + 1e-6;
        t += Number(flag('step', '0.1')), i++
    ) {
        await page.evaluate(async (time) => {
            window.__nightFilm.seek(time);
            for (let k = 0; k < 4; k++) {
                await new Promise((r) => requestAnimationFrame(r));
            }
        }, t);
        await page.screenshot({
            path: join(
                dir,
                `${String(i).padStart(3, '0')}-${(t * 1000).toFixed(0)}ms.png`,
            ),
        });
    }
    console.log(`${i} frames → ${dir}`);
    await browser.close();
}

async function shot(name, path) {
    const { browser, page } = await open();
    await page.goto(`${BASE}${path}`);
    await waitReady(page).catch(() => undefined);
    await page.waitForTimeout(Number(flag('wait', '600')));
    mkdirSync(join(OUT, 'shots'), { recursive: true });
    const file = join(OUT, 'shots', `${name}.png`);
    await page.screenshot({ path: file });
    console.log(file);
    await browser.close();
}

/** poster: the S2 rest frame, canvas only (post included), for the SSR <img> (LCP). */
async function poster(name) {
    const { browser, page } = await open();
    await page.goto(
        `${BASE}/${locale}/design-lab/night?tier=high&film=0&capture=1`,
    );
    await waitReady(page);
    await page.mouse.move(-10, -10);
    await page.waitForTimeout(1500);
    const dir = join(ROOT, 'storage/app/night-posters');
    mkdirSync(dir, { recursive: true });
    const file = join(dir, `${name}.png`);
    // the canvas pixels only (the DOM text above it is real text on the page, not baked in)
    const data = await page.evaluate(() =>
        document
            .querySelector('[data-night-canvas] canvas')
            .toDataURL('image/png'),
    );
    writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
    console.log(file);
    await browser.close();
}

/** stills: canvas-only frames at story positions (vh), for the LOW / reduced tiers. */
async function stills(prefix, ...positions) {
    const { browser, page } = await open();
    await page.goto(
        `${BASE}/${locale}/design-lab/night?tier=high&film=0&capture=1`,
    );
    await waitReady(page);
    await page.mouse.move(-10, -10);
    const dir = join(ROOT, 'storage/app/night-posters');
    mkdirSync(dir, { recursive: true });
    for (const [i, vh] of positions.entries()) {
        await page.evaluate(
            (y) => window.scrollTo(0, y * innerHeight),
            Number(vh),
        );
        await page.waitForTimeout(1600);
        const data = await page.evaluate(() =>
            document
                .querySelector('[data-night-canvas] canvas')
                .toDataURL('image/png'),
        );
        const file = join(dir, `${prefix}-${['a', 'b', 'c', 's4'][i]}.png`);
        writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
        console.log(file);
    }
    await browser.close();
}

/** story: one shot per scroll position (in viewport heights) after the film, settled. */
async function story(name, ...positions) {
    const { browser, page } = await open();
    await page.goto(`${BASE}/${locale}/design-lab/night?tier=${tier}&film=0`);
    await waitReady(page).catch(() => undefined); // LOW has no canvas
    await page.waitForTimeout(800);
    const dir = join(OUT, 'shots', name);
    mkdirSync(dir, { recursive: true });
    for (const vh of positions) {
        await page.evaluate(
            (y) => window.scrollTo(0, y * innerHeight),
            Number(vh),
        );
        await page.waitForTimeout(1400);
        await page.screenshot({ path: join(dir, `${name}-${vh}vh.png`) });
    }
    console.log(`${positions.length} shots → ${dir}`);
    await browser.close();
}

/** Scripted journeys: each returns after the last beat. Pointer moves are real mouse moves. */
const JOURNEYS = {
    async intro(page) {
        await page.waitForTimeout(7000);
    },
    /** the whole film: S0/S1, the seam played by the pointer, the scroll story, the pour */
    async full(page, mark) {
        await page.waitForTimeout(6800);
        mark('seam');
        if (mobile) {
            await page.tap('[data-gender="men"] h2');
            await page.waitForTimeout(900);
            await page.tap('[data-gender="women"] h2');
            await page.waitForTimeout(900);
        } else {
            const y = h * 0.55;
            for (const x of [0.5, 0.8, 0.86, 0.62, 0.3, 0.16, 0.42, 0.5]) {
                await page.mouse.move(w * x, y, { steps: 30 });
                await page.waitForTimeout(350);
            }
            await page.mouse.move(w * 0.5, h * 0.98, { steps: 10 });
        }
        mark('story');
        for (let i = 0; i < 70; i++) {
            await page.mouse.wheel(0, h * 0.065);
            await page.waitForTimeout(110);
        }
        await page.waitForTimeout(1200);
        mark('top');
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.waitForTimeout(1500);
        mark('pour');
        await page.click('[data-gender="men"] a');
        await page.waitForTimeout(3200);
        mark('end');
    },
};

async function video(name, script) {
    const { browser, page } = await open();
    await page.goto(`${BASE}/${locale}/design-lab/night?tier=${tier}&film=1`);
    // start recording the tab as early as possible (auto-accepted capture of this tab)
    await page.evaluate(
        async (mime) => {
            const stream = await navigator.mediaDevices.getDisplayMedia({
                video: { frameRate: 60, displaySurface: 'browser' },
                preferCurrentTab: true,
                audio: false,
            });
            const rec = new MediaRecorder(stream, {
                mimeType: mime,
                videoBitsPerSecond: 12e6,
            });
            const chunks = [];
            rec.ondataavailable = (e) => chunks.push(e.data);
            window.__rec = { rec, chunks, stream };
            rec.start(250);
        },
        flag('codec', 'video/webm;codecs=vp8'),
    );
    const t0 = Date.now();
    const marks = {};
    await JOURNEYS[script](page, (name) => {
        marks[name] = (Date.now() - t0) / 1000;
    });
    const b64 = await page.evaluate(async () => {
        const { rec, chunks, stream } = window.__rec;
        await new Promise((r) => {
            rec.onstop = r;
            rec.stop();
        });
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: 'video/webm' });
        const buf = new Uint8Array(await blob.arrayBuffer());
        let s = '';
        for (let i = 0; i < buf.length; i += 0x8000) {
            s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
        }

        return btoa(s);
    });
    mkdirSync(OUT, { recursive: true });
    const file = join(OUT, `${name}.webm`);
    writeFileSync(file, Buffer.from(b64, 'base64'));
    writeFileSync(
        join(OUT, `${name}.marks.json`),
        JSON.stringify(marks, null, 2),
    );
    console.log(file, JSON.stringify(marks));
    await browser.close();
}

const run = { gpu, frames, shot, video, story, poster, stills }[mode];
if (!run) {
    console.error(
        'usage: gpu | frames <name> <from> <to> | shot <name> <path> | video <name> <journey>',
    );
    process.exit(1);
}
await run(
    ...rest.filter(
        (a, i) =>
            !a.startsWith('--') && !(i > 0 && rest[i - 1].startsWith('--')),
    ),
);
