// P06 screens: sign in, register (+ refused submit), forgot password (+ neutral answer), and the
// account (overview, orders, order, addresses, address form, profile, wishlist) at 390×844 (DPR 2)
// and 1440×900, Arabic and English, plus one reduced-motion shot.
//   P06_EMAIL=… P06_PASSWORD=… node scripts/design/p06_screens.mjs [base=http://localhost:8080]
// The account is a local demo customer (AdminDemoSeeder) whose orders exist; credentials come
// from the environment only.
// → docs/design/screens/p06/<name>-<locale>-<width>.png
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'docs/design/screens/p06');
const BASE = process.argv[2] ?? 'http://localhost:8080';
const EMAIL = process.env.P06_EMAIL;
const PASSWORD = process.env.P06_PASSWORD;
const ORDER = process.env.P06_ORDER ?? 'AM-2026-000001';
if (!EMAIL || !PASSWORD) {
    throw new Error('P06_EMAIL and P06_PASSWORD are required');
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

async function open(size, reduced = false) {
    return browser.newContext({
        viewport: { width: size.w, height: size.h },
        deviceScaleFactor: size.dpr,
        isMobile: size.mobile,
        hasTouch: size.mobile,
        reducedMotion: reduced ? 'reduce' : 'no-preference',
    });
}

const shot = (page, name, full = true) =>
    page.screenshot({ path: join(OUT, `${name}.png`), fullPage: full });

async function go(page, path) {
    await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
}

for (const locale of ['ar', 'en']) {
    for (const size of sizes) {
        const tag = `${locale}-${size.w}`;
        const context = await open(size);
        const page = await context.newPage();

        // guest pages
        await go(page, `/${locale}/login`);
        await shot(page, `login-${tag}`);
        await go(page, `/${locale}/register`);
        await shot(page, `register-${tag}`);
        // a refused submit (phones only: registration is limited to 3 tries a minute per address)
        if (size.mobile) {
            await page.locator('form button[type=submit]').click();
            await page.waitForSelector('[aria-invalid="true"]');
            await page.waitForTimeout(300);
            await shot(page, `register-errors-${tag}`);
        }
        await go(page, `/${locale}/forgot-password`);
        await page
            .locator('input[name=email]')
            .fill(`nobody-${tag}@example.test`);
        await page.locator('form button[type=submit]').click();
        await page.waitForSelector('[role=status] p');
        await shot(page, `forgot-sent-${tag}`);

        // signed in
        await go(page, `/${locale}/login`);
        await page.locator('input[name=email]').fill(EMAIL);
        await page.locator('input[name=password]').fill(PASSWORD);
        await page.locator('form button[type=submit]').click();
        await page.waitForURL(`**/${locale}/account`);
        await page.waitForTimeout(500);
        await shot(page, `account-${tag}`);

        // once: give the demo customer two addresses (the second made default) and three hearts,
        // so the populated lists are shot too (skipped when they exist already)
        if (locale === 'ar' && size.mobile) {
            await go(page, '/ar/account/addresses');
            if ((await page.locator('main address').count()) === 0) {
                for (const [label, area, makeDefault] of [
                    ['البيت', 'الحلة', false],
                    ['العمل', 'الكرادة', true],
                ]) {
                    await go(page, '/ar/account/addresses/new');
                    await page.locator('input[name=phone]').fill('07701234567');
                    await page
                        .locator('select[name=governorate_id]')
                        .selectOption({ index: 1 });
                    await page.locator('input[name=area]').fill(area);
                    await page
                        .locator('input[name=address_line]')
                        .fill('شارع ٤٠، قرب مول BDC');
                    await page.locator('input[name=label]').fill(label);
                    const box = page.getByRole('checkbox');
                    if (makeDefault && (await box.count()) > 0) {
                        await box.click();
                    }
                    await page.locator('form button[type=submit]').click();
                    await page.waitForURL('**/ar/account/addresses');
                }
            }
            for (const slug of ['taif-rose', 'cedre-noir', 'lune-blanche']) {
                await go(page, `/ar/products/${slug}`);
                const add = page.getByRole('button', {
                    name: 'أضف إلى المفضلة',
                });
                if ((await add.count()) > 0) {
                    await add.first().click();
                    await page.waitForTimeout(600);
                }
            }
        }

        for (const [name, path] of [
            ['orders', '/account/orders'],
            ['order', `/account/orders/${ORDER}`],
            ['addresses', '/account/addresses'],
            ['address-new', '/account/addresses/new'],
            ['profile', '/account/profile'],
            ['wishlist', '/wishlist'],
        ]) {
            await go(page, `/${locale}${path}`);
            await shot(page, `${name}-${tag}`);
        }

        // the password toggle shown, on the profile page
        await go(page, `/${locale}/account/profile`);
        await page.locator('input[name=current_password]').fill('example-only');
        await page.locator('input[name=current_password] + button').click();
        await shot(page, `profile-password-shown-${tag}`, false);

        // the delete-address dialog
        await go(page, `/${locale}/account/addresses`);
        await page.locator('main li button').last().click();
        await page.waitForSelector('[role=dialog]');
        await page.waitForTimeout(300);
        await shot(page, `address-delete-${tag}`, false);
        await page.keyboard.press('Escape');

        await context.close();
    }
}

// reduced motion: the account overview on a phone (layout must be identical)
{
    const context = await open(sizes[0], true);
    const page = await context.newPage();
    await go(page, '/ar/login');
    await page.locator('input[name=email]').fill(EMAIL);
    await page.locator('input[name=password]').fill(PASSWORD);
    await page.locator('form button[type=submit]').click();
    await page.waitForURL('**/ar/account');
    await page.waitForTimeout(500);
    await shot(page, 'account-ar-390-reduced');
    await context.close();
}

await browser.close();
console.log(`screens → ${OUT}`);
