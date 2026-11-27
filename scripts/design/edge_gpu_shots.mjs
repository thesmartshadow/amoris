#!/usr/bin/env node
// P10a-fixes #2: the collection headers, card rows and home band on this PC's real GPU (headed
// Google Chrome, hardware WebGL — never SwiftShader), the stack up. Live = the tier the real GPU
// picks; still = ?tier=low. (The OLD | C′ | D comparison sheets: docs/design/screens/p10a-fixes/.)
//
//   LOCALE=en node scripts/design/edge_gpu_shots.mjs [only-these-shot-names...]
//   → storage/screens/p10a-fixes/gpu/final-<locale>/<shot>-<size>.png
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'storage/screens/p10a-fixes/gpu');
const BASE = process.env.BASE ?? 'http://localhost:8080';
const locale = process.env.LOCALE ?? 'ar';
const only = process.argv.slice(2);

const sizes = [
    { name: '390', width: 390, height: 844 },
    { name: '1440', width: 1440, height: 900 },
];
const shots = [
    { name: 'men-live', path: '/LOCALE/collections/men', live: true },
    { name: 'women-live', path: '/LOCALE/collections/women', live: true },
    { name: 'men-still', path: '/LOCALE/collections/men', tier: 'low' },
    { name: 'women-still', path: '/LOCALE/collections/women', tier: 'low' },
    { name: 'unisex', path: '/LOCALE/collections/unisex', tier: 'low' },
    {
        name: 'women-cards',
        path: '/LOCALE/collections/women',
        tier: 'low',
        cards: true,
    },
    {
        name: 'men-cards',
        path: '/LOCALE/collections/men',
        tier: 'low',
        cards: true,
    },
    { name: 'home-band', path: '/LOCALE', tier: 'low', band: true },
    {
        name: 'women-live-scrolled',
        path: '/LOCALE/collections/women',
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

{
    const edge = `final-${locale}`;
    mkdirSync(join(OUT, edge), { recursive: true });
    for (const size of sizes) {
        for (const shot of shots.filter(
            (x) => !only.length || only.includes(x.name),
        )) {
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
            if (shot.tier) {
                q.set('tier', shot.tier);
            }
            await page.goto(
                `${BASE}${shot.path.replace('LOCALE', locale)}?${q}`,
                {
                    waitUntil: 'networkidle',
                },
            );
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
                        '[data-gender] [data-card-backdrop]',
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
