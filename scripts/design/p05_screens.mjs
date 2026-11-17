// P05 screens on the host's headed Chrome (real GPU, so the night collections render live):
// listing, collection, brand, offers, search (overlay + results), product (+ sticky bar), brands
// at 390×844 (DPR 2) and 1440×900, Arabic and English, plus reduced-motion and interaction states.
//   node scripts/design/p05_screens.mjs [base=http://localhost:8080]
// → docs/design/screens/p05/<name>-<locale>-<width>.png
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'docs/design/screens/p05');
const BASE = process.argv[2] ?? 'http://localhost:8080';
mkdirSync(OUT, { recursive: true });

const sizes = [
    { w: 390, h: 844, dpr: 2, mobile: true },
    { w: 1440, h: 900, dpr: 1, mobile: false },
];
const pages = [
    ['products', '/products'],
    ['collection-men', '/collections/men'],
    ['collection-unisex', '/collections/unisex'],
    ['brand-amoris', '/brands/amoris'],
    ['offers', '/offers'],
    ['brands', '/brands'],
    ['search-results', '/search?q=%D8%B9%D9%88%D8%AF'],
    ['product-house', '/products/amoris-femme'],
    ['product', '/products/tuberose-satin'],
];

const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: false,
    ignoreDefaultArgs: ['--enable-automation'],
    args: [
        '--ignore-gpu-blocklist',
        '--disable-backgrounding-occluded-windows',
        '--disable-renderer-backgrounding',
    ],
});

async function open(size, reduced = false) {
    const context = await browser.newContext({
        viewport: { width: size.w, height: size.h },
        deviceScaleFactor: size.dpr,
        isMobile: size.mobile,
        hasTouch: size.mobile,
        reducedMotion: reduced ? 'reduce' : 'no-preference',
    });
    // returning visitor: no S0 cover on the night collections
    await context.addInitScript(() => {
        try {
            localStorage.setItem('amoris.night.seen', '1');
        } catch {}
    });

    return context;
}

const shot = (page, name) =>
    page.screenshot({ path: join(OUT, `${name}.png`) });

for (const locale of ['ar', 'en']) {
    for (const size of sizes) {
        const context = await open(size);
        const page = await context.newPage();
        for (const [name, path] of pages) {
            await page.goto(`${BASE}/${locale}${path}`, {
                waitUntil: 'networkidle',
            });
            await page.waitForTimeout(
                name.startsWith('collection-men') ? 5000 : 900,
            );
            await shot(page, `${name}-${locale}-${size.w}`);
        }
        // product: scrolled to the size selector; phones also past it (the sticky add bar)
        await page.goto(`${BASE}/${locale}/products/tuberose-satin`, {
            waitUntil: 'networkidle',
        });
        await page.evaluate(() =>
            document
                .querySelector('main fieldset')
                ?.scrollIntoView({ block: 'center' }),
        );
        await page.waitForTimeout(500);
        await shot(page, `product-buy-${locale}-${size.w}`);
        if (size.mobile) {
            // past the buy block, before the footer: the sticky add bar in the thumb zone
            await page.evaluate(() =>
                document
                    .querySelector('#similar-title')
                    ?.scrollIntoView({ block: 'center' }),
            );
            await page.waitForTimeout(600);
            await shot(page, `product-sticky-${locale}-${size.w}`);
        }
        // filter sheet open
        await page.goto(`${BASE}/${locale}/products`, {
            waitUntil: 'networkidle',
        });
        await page
            .locator('main button[aria-haspopup="dialog"]')
            .first()
            .click();
        await page.waitForTimeout(700);
        await shot(page, `filter-sheet-${locale}-${size.w}`);
        // search overlay with suggestions
        await page.keyboard.press('Escape');
        await page.waitForTimeout(300);
        await page.keyboard.press('/');
        await page.locator('input[type="search"]:focus').waitFor();
        await page.keyboard.type(locale === 'ar' ? 'عود' : 'oud', {
            delay: 40,
        });
        await page.waitForTimeout(1200);
        await shot(page, `search-overlay-${locale}-${size.w}`);
        await context.close();
    }
}

// reduced motion: the same layout, nothing missing
for (const size of sizes) {
    const context = await open(size, true);
    const page = await context.newPage();
    for (const [name, path] of [
        ['collection-men', '/collections/men'],
        ['product', '/products/tuberose-satin'],
    ]) {
        await page.goto(`${BASE}/ar${path}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(1500);
        await shot(page, `${name}-reduced-ar-${size.w}`);
    }
    await context.close();
}

await browser.close();
console.log(OUT);
