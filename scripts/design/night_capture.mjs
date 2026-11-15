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
const OUT = join(ROOT, process.env.NIGHT_OUT ?? 'docs/design/videos/p01d-r4');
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
        // round 4: no "controlled by automated software" bar (it took content height)
        ignoreDefaultArgs: ['--enable-automation'],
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

/** poster: the S2 rest frame, canvas only (post included), for the SSR <img> (LCP).
 *  P04: --tier picks the tier the poster stands in for (phones run MID: --tier mid). */
async function poster(name) {
    const { browser, page } = await open();
    await page.goto(
        `${BASE}/${locale}/design-lab/night?tier=${tier}&film=0&capture=1`,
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

/** stillsAt (P04): canvas-only frames at scene anchors instead of raw vh (the rail moved the
 *  story down): story:<0..1> through the S3 section, s4:<0..1>. One file per chapter a/b/c/s4. */
async function stillsAt(prefix, ...anchors) {
    const { browser, page } = await open();
    await page.goto(
        `${BASE}/${locale}/design-lab/night?tier=high&film=0&capture=1&clean=1`,
    );
    await waitReady(page);
    await page.mouse.move(-10, -10);
    // LOW / reduced show the men's notes with these stills: the story bottle must be the men's
    await page.evaluate(() => {
        window.__nightStore.storyGender = 'men';
        window.__nightStore.wake();
    });
    const dir = join(ROOT, 'storage/app/night-posters');
    mkdirSync(dir, { recursive: true });
    for (const [i, anchor] of anchors.entries()) {
        const [scene, frac] = anchor.split(':');
        const to = await page.evaluate(
            ([scene, frac]) => {
                const el = document.querySelector(`[data-scene="${scene}"]`);
                const top = el.getBoundingClientRect().top + scrollY;

                return Math.round(
                    top +
                        Math.max(0, el.offsetHeight - innerHeight) *
                            Number(frac),
                );
            },
            [scene, frac],
        );
        const from = await page.evaluate(() => scrollY);
        for (let k = 1; k <= 24; k++) {
            await page.evaluate(
                (y) => window.scrollTo(0, y),
                Math.round(from + ((to - from) * k) / 24),
            );
            await page.waitForTimeout(40);
        }
        await page.waitForTimeout(1800);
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
            // round 4: a finger swipes the seam both ways (real touch events)
            const cdp = await page.context().newCDPSession(page);
            const touch = (type, x) =>
                cdp.send('Input.dispatchTouchEvent', {
                    type,
                    touchPoints:
                        type === 'touchEnd' ? [] : [{ x, y: h * 0.55 }],
                });
            for (const [from, to] of [
                [0.5, 0.85],
                [0.85, 0.15],
                [0.15, 0.7],
            ]) {
                await touch('touchStart', w * from);
                for (let i = 1; i <= 24; i++) {
                    await touch(
                        'touchMove',
                        w * (from + ((to - from) * i) / 24),
                    );
                    await page.waitForTimeout(16);
                }
                await touch('touchEnd', w * to);
                await page.waitForTimeout(700);
            }
        } else {
            const y = h * 0.55;
            for (const x of [0.5, 0.8, 0.86, 0.62, 0.3, 0.16, 0.42, 0.5]) {
                await page.mouse.move(w * x, y, { steps: 30 });
                await page.waitForTimeout(350);
            }
            await page.mouse.move(w * 0.5, h * 0.98, { steps: 10 });
        }
        mark('story');
        // round 4: hero → bestsellers rail → story → S4 (the rail added ~2 viewports)
        const total = await page.evaluate(
            () => document.documentElement.scrollHeight - innerHeight,
        );
        const steps = Math.ceil(total / (h * 0.065));
        for (let i = 0; i < steps; i++) {
            if (mobile) {
                await page.evaluate((dy) => window.scrollBy(0, dy), h * 0.065);
            } else {
                await page.mouse.wheel(0, h * 0.065);
            }
            await page.waitForTimeout(90);
        }
        await page.waitForTimeout(1200);
        mark('top');
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.waitForTimeout(1500);
        mark('pour');
        if (mobile) {
            await page.tap('[data-gender="men"] a[data-night-cue]');
        } else {
            await page.click('[data-gender="men"] a[data-night-cue]');
        }
        await page.waitForTimeout(3200);
        // round 4: the back button replays the pour's rise
        mark('back');
        await page.goBack();
        await page.waitForTimeout(2200);
        mark('end');
    },
};

/** Round 4: every video is a CDP screencast of the page's own compositor frames
 *  (timestamped, assembled with ffmpeg at a 60 fps timeline). The tab capture recorded the
 *  real window surface, which on this Wayland host never matched the emulated viewport
 *  (1424 × 816 of 1440 × 900 — the bottom ~9 % was cropped; a 390 × 844 phone does not fit a
 *  1080 px screen with the browser chrome). ~50 fps of distinct frames on the host. */
async function screencast(name, script) {
    const { browser, page } = await open();
    const cdp = await page.context().newCDPSession(page);
    const dir = join(OUT, 'frames-tmp', name);
    mkdirSync(dir, { recursive: true });
    const frames = [];
    cdp.on('Page.screencastFrame', async (f) => {
        const file = join(dir, `${String(frames.length).padStart(5, '0')}.jpg`);
        writeFileSync(file, Buffer.from(f.data, 'base64'));
        frames.push({ file, t: f.metadata.timestamp });
        await cdp
            .send('Page.screencastFrameAck', { sessionId: f.sessionId })
            .catch(() => undefined);
    });
    await page.goto(
        `${BASE}/${locale}/design-lab/night?tier=${tier}&film=1&clean=1`,
    );
    await cdp.send('Page.startScreencast', {
        format: 'jpeg',
        quality: 88,
        maxWidth: w * dpr,
        maxHeight: h * dpr,
        everyNthFrame: 1,
    });
    const t0 = Date.now();
    const marks = {};
    await JOURNEYS[script](page, (n) => {
        marks[n] = (Date.now() - t0) / 1000;
    });
    await cdp.send('Page.stopScreencast');
    const list = frames
        .map((f, i) => {
            const next = frames[i + 1]?.t ?? f.t + 1 / 30;

            return `file '${f.file}'\nduration ${Math.max(0.001, next - f.t).toFixed(4)}`;
        })
        .join('\n');
    const listFile = join(dir, 'list.txt');
    writeFileSync(listFile, list);
    const file = join(OUT, `${name}.webm`);
    const { execFileSync } = await import('node:child_process');
    execFileSync('ffmpeg', [
        '-loglevel',
        'error',
        '-y',
        '-f',
        'concat',
        '-safe',
        '0',
        '-i',
        listFile,
        '-vf',
        'fps=60',
        '-c:v',
        'libvpx',
        '-b:v',
        '6M',
        file,
    ]);
    writeFileSync(
        join(OUT, `${name}.marks.json`),
        JSON.stringify(marks, null, 2),
    );
    console.log(file, frames.length, 'frames', JSON.stringify(marks));
    await browser.close();
}

async function video(name, script) {
    return screencast(name, script);
}

/** the P01d tab capture (kept for reference; crops on this host, see screencast) */
async function tabCapture(name, script) {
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

const run = {
    gpu,
    frames,
    shot,
    video,
    tabCapture,
    story,
    poster,
    stills,
    stillsAt,
}[mode];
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
