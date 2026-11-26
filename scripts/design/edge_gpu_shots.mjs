#!/usr/bin/env node
// P10a-fixes #2: OLD | C' | D on this PC's real GPU (headed Google Chrome, hardware WebGL — never
// SwiftShader), the stack up. Live = the tier the real GPU picks; still = ?tier=low.
//
//   node scripts/design/edge_gpu_shots.mjs [fade|ombre|flat ...]
//   → storage/screens/p10a-fixes/gpu/<edge>/<shot>-<size>.png
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'storage/screens/p10a-fixes/gpu');
const BASE = process.env.BASE ?? 'http://localhost:8080';
const edges = process.argv.slice(2).length
    ? process.argv.slice(2)
    : ['fade', 'ombre', 'flat'];

const sizes = [
    { name: '390', width: 390, height: 844 },
    { name: '1440', width: 1440, height: 900 },
];
const shots = [
    { name: 'men-live', path: '/ar/collections/men', live: true },
    { name: 'women-live', path: '/ar/collections/women', live: true },
    { name: 'men-still', path: '/ar/collections/men', tier: 'low' },
    { name: 'women-still', path: '/ar/collections/women', tier: 'low' },
    { name: 'unisex', path: '/ar/collections/unisex', tier: 'low' },
    {
        name: 'women-cards',
        path: '/ar/collections/women',
        tier: 'low',
        cards: true,
    },
    {
        name: 'men-cards',
        path: '/ar/collections/men',
        tier: 'low',
        cards: true,
    },
    { name: 'home-band', path: '/ar', tier: 'low', band: true },
    {
        name: 'women-live-scrolled',
        path: '/ar/collections/women',
        live: true,
        scroll: 150,
    },
];

const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: false,
    ignoreDefaultArgs: ['--enable-automation'],
    args: [
        '--ignore-gpu-blocklist',
        '--disable-backgrounding-occluded-windows',
        '--disable-renderer-backgrounding',
        '--hide-scrollbars',
    ],
});
const gpu = await (async () => {
    const p = await browser.newPage();
    const info = await p.evaluate(() => {
        const gl = document.createElement('canvas').getContext('webgl2');
        const ext = gl?.getExtension('WEBGL_debug_renderer_info');
        return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'no webgl2';
    });
    await p.close();
    return info;
})();
console.log('renderer:', gpu);
if (/swiftshader|llvmpipe/i.test(gpu)) {
    console.error(
        'not a hardware renderer — refusing to take "real GPU" shots',
    );
    process.exit(1);
}

for (const edge of edges) {
    mkdirSync(join(OUT, edge), { recursive: true });
    for (const size of sizes) {
        for (const shot of shots) {
            const mobile = size.width < 768;
            const context = await browser.newContext({
                viewport: { width: size.width, height: size.height },
                deviceScaleFactor: mobile ? 2 : 1,
                isMobile: mobile,
                hasTouch: mobile,
            });
            await context.addInitScript(() => {
                try {
                    localStorage.setItem('amoris.night.seen', '1');
                } catch {}
            });
            const page = await context.newPage();
            const q = new URLSearchParams();
            if (edge !== 'fade') {
                q.set('edge', edge);
            }
            if (shot.tier) {
                q.set('tier', shot.tier);
            }
            await page.goto(`${BASE}${shot.path}?${q}`, {
                waitUntil: 'networkidle',
            });
            await page.waitForSelector('html[data-motion]', { timeout: 30000 });
            if (shot.live) {
                await page
                    .waitForSelector('[data-night-canvas][data-ready]', {
                        state: 'attached',
                        timeout: 30000,
                    })
                    .catch(() =>
                        console.warn(
                            `${edge} ${shot.name} ${size.name}: no live canvas (tier fell back)`,
                        ),
                    );
            }
            if (shot.band) {
                await page
                    .locator('[data-paper-edge]')
                    .first()
                    .scrollIntoViewIfNeeded();
                await page.mouse.wheel(0, -160);
            }
            if (shot.cards) {
                // the first card row near the top of the screen (phones included)
                await page.evaluate(() => {
                    const card = document.querySelector(
                        '[data-gender] .ombre-soft',
                    );
                    if (card) {
                        window.scrollTo(
                            0,
                            card.getBoundingClientRect().top +
                                window.scrollY -
                                90,
                        );
                    }
                });
            }
            if (shot.scroll) {
                await page.mouse.wheel(0, shot.scroll);
            }
            await page.waitForTimeout(2500);
            const file = join(OUT, edge, `${shot.name}-${size.name}.png`);
            await page.screenshot({ path: file });
            console.log(file.replace(`${ROOT}/`, ''));
            await context.close();
        }
    }
}
await browser.close();
