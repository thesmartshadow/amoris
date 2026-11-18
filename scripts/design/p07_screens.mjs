// P07 screens: cart page, cart drawer, checkout (new address + saved addresses), success page
// at 390×844 (DPR 2) and 1440×900, Arabic and English. Viewport shots (fixed header in place)
// plus full-page checkout. A demo customer with saved addresses (P06 screens) places real orders
// on the local demo data.
//   P07_EMAIL=… P07_PASSWORD=… node scripts/design/p07_screens.mjs [base=http://localhost:8080]
// → docs/design/screens/p07/<name>-<locale>-<width>.png
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'docs/design/screens/p07');
const BASE = process.argv[2] ?? 'http://localhost:8080';
const EMAIL = process.env.P07_EMAIL;
const PASSWORD = process.env.P07_PASSWORD;
if (!EMAIL || !PASSWORD) {
    throw new Error('P07_EMAIL and P07_PASSWORD are required');
}
mkdirSync(OUT, { recursive: true });

const sizes = [
    { w: 390, h: 844, dpr: 2, mobile: true },
    { w: 1440, h: 900, dpr: 1, mobile: false },
];
const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
});
const shot = (page, name, fullPage = false) =>
    page.screenshot({ path: join(OUT, `${name}.png`), fullPage });

async function go(page, path) {
    await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
}

async function add(page, locale, slug, ml) {
    await go(page, `/${locale}/products/${slug}`);
    await page
        .locator('label', { hasText: new RegExp(`${ml} (مل|ml)`) })
        .click();
    await page
        .locator('main form button[type=submit], main button')
        .filter({ hasText: locale === 'ar' ? 'أضف إلى السلة' : 'Add to cart' })
        .first()
        .click();
    await page.waitForTimeout(800);
}

for (const locale of ['ar', 'en']) {
    for (const size of sizes) {
        const tag = `${locale}-${size.w}`;
        const context = await browser.newContext({
            viewport: { width: size.w, height: size.h },
            deviceScaleFactor: size.dpr,
            isMobile: size.mobile,
            hasTouch: size.mobile,
        });
        const page = await context.newPage();
        await go(page, `/${locale}/login`);
        await page.locator('input[name=email]').fill(EMAIL);
        await page.locator('input[name=password]').fill(PASSWORD);
        await page.locator('form button[type=submit]').click();
        await page.waitForURL(`**/${locale}/account`);

        await add(page, locale, 'silk-neroli', 50);
        await add(page, locale, 'white-musk', 100);

        // drawer over the product page
        await page.locator('[data-cart-target]').click();
        await page.waitForTimeout(1200);
        await shot(page, `drawer-${tag}`);
        await page.keyboard.press('Escape');

        await go(page, `/${locale}/cart`);
        await shot(page, `cart-${tag}`);

        await go(page, `/${locale}/checkout`);
        await shot(page, `checkout-${tag}`);
        await shot(page, `checkout-full-${tag}`, true);
        // the new-address form
        const fresh = page.locator('label', {
            hasText: locale === 'ar' ? 'عنوان جديد' : 'A new address',
        });
        if (await fresh.count()) {
            await fresh.click();
            await page.waitForTimeout(300);
            await shot(page, `checkout-new-address-${tag}`, true);
            await page
                .locator('label')
                .filter({ has: page.locator('input[name=address_choice]') })
                .first()
                .click();
        }

        await page.locator('form button[type=submit]').last().click();
        await page.waitForURL(/\/checkout\/done\//);
        await page.waitForTimeout(600);
        await shot(page, `done-${tag}`);
        await shot(page, `done-full-${tag}`, true);
        await context.close();
    }
}

await browser.close();
console.log(`screens → ${OUT}`);
