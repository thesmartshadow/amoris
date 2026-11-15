#!/usr/bin/env node
// P04: stills of the production storefront on the host's real GPU (headed Chrome), at named
// anchors instead of page fractions (the store home is longer than the lab):
//   hero · rail (first paper section) · story:<0..1> (through the S3 scroll) · s4:<0..1> ·
//   footer · top
// The store has no tier switch: the host GPU auto-detects (HIGH on this laptop, including the
// 390 captures; HIGH portrait framings use the matte floor since P04 D1).
// Scrolls in steps so ScrollTrigger and the damped camera follow, then saves the viewport.
//
//   node scripts/design/store_stills.mjs <url> <out-prefix> <w>x<h> <dpr> <anchors,comma> [reduced]
//   e.g. node scripts/design/store_stills.mjs http://localhost:8080/ar /tmp/s 1440x900 1 hero,story:0.75,s4:1
// → <out-prefix>-<anchor>.png
import { chromium } from 'playwright-core';

const [url, out, size = '1440x900', dpr = '1', anchors = 'hero', reduced] =
    process.argv.slice(2);
const [w, h] = size.split('x').map(Number);
const mobile = w < 768;
const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: false,
    args: [
        '--ignore-gpu-blocklist',
        '--disable-backgrounding-occluded-windows',
        '--disable-renderer-backgrounding',
        '--disable-features=CalculateNativeWinOcclusion',
        `--window-size=${w + 40},${h + 160}`,
    ],
});
const context = await browser.newContext({
    viewport: { width: w, height: h },
    deviceScaleFactor: Number(dpr),
    isMobile: mobile,
    hasTouch: mobile,
    reducedMotion: reduced === 'reduced' ? 'reduce' : 'no-preference',
});
// a returning visitor: the S0 cover and the full film are not part of these stills
await context.addInitScript(() => {
    try {
        localStorage.setItem('amoris.night.seen', '1');
    } catch {}
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
});
await page.goto(url);
await page
    .waitForSelector('[data-night-canvas][data-ready]', { timeout: 20000 })
    .catch(() => console.log('no canvas ready (LOW / reduced / off?)'));
await page.waitForTimeout(3500);

async function targetY(anchor) {
    const [name, frac = '0'] = anchor.split(':');
    return page.evaluate(
        ([name, frac]) => {
            const max = document.documentElement.scrollHeight - innerHeight;
            const el =
                name === 'rail'
                    ? document
                          .querySelector('[data-section]')
                          ?.closest('section')
                    : name === 'footer'
                      ? document.querySelector('footer')
                      : document.querySelector(`[data-scene="${name}"]`);
            if (name === 'top' || !el) {
                return 0;
            }
            const top = el.getBoundingClientRect().top + scrollY;
            const span = Math.max(0, el.offsetHeight - innerHeight);
            return Math.min(max, Math.round(top + span * Number(frac)));
        },
        [name, frac],
    );
}

for (const anchor of anchors.split(',')) {
    const from = await page.evaluate(() => scrollY);
    const to = await targetY(anchor);
    for (let i = 1; i <= 24; i++) {
        await page.evaluate(
            (y) => window.scrollTo(0, y),
            Math.round(from + ((to - from) * i) / 24),
        );
        await page.waitForTimeout(40);
    }
    await page.waitForTimeout(1800);
    await page.screenshot({ path: `${out}-${anchor.replace(':', '_')}.png` });
}
if (errors.length) {
    console.log('console errors:\n' + errors.join('\n'));
}
await browser.close();
