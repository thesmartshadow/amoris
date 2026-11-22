// P08 screens (step 0 + motion), on the real flow with a fresh local customer:
//   register (email left unconfirmed) → two saved addresses → order → success page and order
//   page with "confirm your email to receive order emails" → sign out → reset the password
//   through the emailed link (Mailpit) → the never-verified account keeps its addresses,
//   flagged: account notice, address book marks, checkout with no address preselected; the
//   cart drawer (motion: sheet from its edge).
// 390×844 (DPR 2) and 1440×900, Arabic and English.
//   node scripts/design/p08_screens.mjs [base=http://localhost:8080]
// → docs/design/screens/p08/<name>-<locale>-<width>.png   (Mailpit on http://localhost:8025)
import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'docs/design/screens/p08');
const BASE = process.argv[2] ?? 'http://localhost:8080';
const MAILPIT = process.env.MAILPIT ?? 'http://localhost:8025';
mkdirSync(OUT, { recursive: true });

const email = `p08-${Date.now()}@demo.amoris.test`;
const password = randomBytes(12).toString('base64url');
const newPassword = randomBytes(12).toString('base64url');

const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
});
const sizes = {
    390: {
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
    },
    1440: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};

async function go(page, path) {
    await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' });
    await page.locator('html[data-motion]').waitFor({ state: 'attached' });
    await page.waitForTimeout(700);
}

async function shots(state, name, paths, fullPage = false, prepare = null) {
    for (const [width, size] of Object.entries(sizes)) {
        const context = await browser.newContext({
            ...size,
            storageState: state,
        });
        const page = await context.newPage();
        for (const [locale, path] of Object.entries(paths)) {
            await go(page, path);
            if (prepare) {
                await prepare(page, locale);
                await page.waitForTimeout(300);
            }
            await page.screenshot({
                path: join(OUT, `${name}-${locale}-${width}.png`),
                fullPage,
            });
        }
        await context.close();
    }
}

async function addToCart(page, locale) {
    await go(page, `/${locale}/products/tuberose-satin`);
    await page.locator('label', { hasText: /50 (مل|ml)/ }).click();
    await page
        .getByRole('button', {
            name: locale === 'ar' ? 'أضف إلى السلة' : 'Add to cart',
            exact: true,
        })
        .first()
        .click();
    await page.getByTestId('cart-count').waitFor();
}

async function address(page, label, line, isDefault) {
    await go(page, '/ar/account/addresses/new');
    await page.getByLabel(/^اسم العنوان/).fill(label);
    await page.getByLabel('اسم المستلم').fill('زبون التجربة');
    await page.getByLabel(/رقم موبايل المستلم/).fill('07701234567');
    await page.getByLabel('المحافظة').selectOption({ index: 1 });
    await page.getByLabel('المنطقة أو الحي').fill('الكرادة');
    await page.getByLabel('العنوان وأقرب نقطة دالة').fill(line);
    const box = page.getByRole('checkbox', { name: 'اجعله العنوان الافتراضي' });
    if ((await box.count()) > 0 && isDefault !== (await box.isChecked())) {
        await box.click();
    }
    await page.getByRole('button', { name: 'احفظ العنوان' }).click();
    await page.waitForURL('**/ar/account/addresses');
}

// 1. register (unconfirmed), sign in, two addresses, one order
const context = await browser.newContext(sizes[1440]);
const page = await context.newPage();
await go(page, '/ar/register');
await page.getByLabel('الاسم').fill('زبون التجربة');
await page.getByLabel('البريد الإلكتروني').fill(email);
await page.getByLabel('كلمة المرور', { exact: true }).fill(password);
await page.getByRole('button', { name: 'أنشئ الحساب' }).click();
await page.waitForURL('**/ar/register/check-email');
await go(page, '/ar/login');
await page.getByLabel('البريد الإلكتروني').fill(email);
await page.getByLabel('كلمة المرور', { exact: true }).fill(password);
await page.getByRole('button', { name: 'دخول' }).click();
await page.waitForURL((u) => !u.pathname.endsWith('/login'));
await address(page, 'البيت', 'شارع 62، قرب الجسر', true);
await address(page, 'العمل', 'شارع السعدون، بناية 4', false);
await addToCart(page, 'ar');
await go(page, '/ar/checkout');
await page.getByRole('radio').first().check({ force: true });
await page
    .getByRole('button', { name: /^أكّد الطلب/ })
    .last()
    .click();
await page.waitForURL('**/checkout/done/**');
const number = page.url().split('/').pop();
let state = await context.storageState();
await shots(state, 'done-verify', {
    ar: `/ar/checkout/done/${number}`,
    en: `/en/checkout/done/${number}`,
});
await shots(state, 'order-verify', {
    ar: `/ar/account/orders/${number}`,
    en: `/en/account/orders/${number}`,
});

// 2. sign out, reset through the emailed link: the never-verified account's addresses are flagged
await context.clearCookies();
await go(page, '/ar/forgot-password');
await page.getByLabel('البريد الإلكتروني').fill(email);
await page.getByRole('button', { name: 'أرسل الرابط' }).click();
let link = null;
for (let i = 0; i < 20 && !link; i++) {
    await page.waitForTimeout(500);
    const found = await (
        await fetch(
            `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`,
        )
    ).json();
    for (const m of found.messages ?? []) {
        const full = await (
            await fetch(`${MAILPIT}/api/v1/message/${m.ID}`)
        ).json();
        link ??=
            (full.HTML ?? full.Text ?? '')
                .match(/https?:\/\/[^"'\s<>]+reset-password\/[^"'\s<>]+/)?.[0]
                ?.replaceAll('&amp;', '&') ?? null;
    }
}
if (!link) {
    throw new Error('no reset link in Mailpit');
}
await page.goto(link);
await page.locator('html[data-motion]').waitFor({ state: 'attached' });
await page.getByLabel('كلمة المرور الجديدة', { exact: true }).fill(newPassword);
await page.getByRole('button', { name: 'احفظ كلمة المرور' }).click();
await page
    .waitForURL((u) => !u.pathname.includes('reset-password'), {
        timeout: 15_000,
    })
    .catch(async (e) => {
        await page.screenshot({ path: join(OUT, '_reset-failed.png') });
        throw e;
    });
await go(page, '/ar/login');
await page.getByLabel('البريد الإلكتروني').fill(email);
await page.getByLabel('كلمة المرور', { exact: true }).fill(newPassword);
await page.getByRole('button', { name: 'دخول' }).click();
await page.waitForURL((u) => !u.pathname.endsWith('/login'));
await addToCart(page, 'ar');
state = await context.storageState();
await shots(state, 'account-review', { ar: '/ar/account', en: '/en/account' });
await shots(state, 'addresses-review', {
    ar: '/ar/account/addresses',
    en: '/en/account/addresses',
});
await shots(state, 'checkout-choose', {
    ar: '/ar/checkout',
    en: '/en/checkout',
});
// the end of the address choice in the viewport: the sticky submit bar in its real place
// (a full-page capture leaves the bar at its viewport position, over the content)
await shots(
    state,
    'checkout-choose-end',
    { ar: '/ar/checkout', en: '/en/checkout' },
    false,
    async (page, locale) =>
        page
            .getByText(locale === 'ar' ? 'عنوان جديد' : 'A new address', {
                exact: true,
            })
            .scrollIntoViewIfNeeded(),
);

// 3. motion: the cart drawer (sheet from its edge, end state)
for (const [width, size] of Object.entries(sizes)) {
    const ctx = await browser.newContext({ ...size, storageState: state });
    const p = await ctx.newPage();
    await go(p, '/ar/products');
    await p
        .locator('header')
        .getByRole('link', { name: /السلة/ })
        .first()
        .click();
    await p
        .getByRole('dialog', { name: 'السلة' })
        .locator('li')
        .first()
        .waitFor();
    await p.waitForTimeout(600);
    await p.screenshot({ path: join(OUT, `drawer-ar-${width}.png`) });
    await ctx.close();
}
await context.close();
await browser.close();
console.log(`screens in ${OUT} (customer ${email.replace(/@.*/, '@…')})`);
