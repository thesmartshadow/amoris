import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { Browser, Page } from '@playwright/test';
import { demoOwner, signInAdmin, totp } from '../e2e/support/admin';
import { expect, test, watch } from './support/qa';
import type { QA } from './support/qa';
import { waitForMail } from './support/mailpit';

// UAT AD-01, AD-02 (the owner's sign-in with the app code, a remembered device) and ST-01…ST-05
// (a staff account from creation to "sign out everywhere"), plus EM-05 (the enrolment code
// e-mail). One test, in order: Filament allows 5 sign-in calls a minute per address (an MFA
// sign-in is two) and accepts a code once per 30 s step — a refused sign-in waits the minute out
// (never a raised limit), a code is never sent twice in one step. Staff accounts are
// qa-staff-*@demo.amoris.test (removed by amoris:delete-demo-data).

const LAST_STEP = 'storage/playwright/.auth/totp-step';
const step = (at = Date.now()) => Math.floor(at / 30_000);

/** A fresh code for `secret`: waits for a 30 s step no earlier sign-in of this run used. */
async function freshCode(secret: string): Promise<string> {
    const last = existsSync(LAST_STEP)
        ? Number(readFileSync(LAST_STEP, 'utf8'))
        : 0;
    await expect
        .poll(() => step(), { timeout: 35_000, intervals: [1_000] })
        .toBeGreaterThan(last);
    const now = step();
    writeFileSync(LAST_STEP, String(now));
    return totp(secret, now * 30_000);
}

const refusal = (page: Page) => page.locator('.fi-no-notification-title');

/** Email + password on /admin/login; waits out the panel's per-minute limit if it refuses. */
async function password(
    page: Page,
    email: string,
    pass: string,
): Promise<void> {
    for (let i = 0; i < 3; i++) {
        await page.goto('/admin/login');
        if (!page.url().includes('/admin/login')) {
            return;
        }
        await page.locator('input[type="email"]').fill(email);
        await page.locator('input[type="password"]').fill(pass);
        await page.locator('form button[type="submit"]').click();
        await expect
            .poll(
                async () =>
                    (await refusal(page).isVisible())
                        ? 'refused'
                        : (await page
                                .locator('input[autocomplete="one-time-code"]')
                                .isVisible())
                          ? 'code'
                          : new URL(page.url()).pathname,
                { timeout: 20_000 },
            )
            .not.toBe('/admin/login');
        if (!(await refusal(page).isVisible())) {
            return;
        }
        const text = await refusal(page).first().innerText();
        if (!/محاولات|كثيرة|دقيقة|ثانية/.test(text)) {
            throw new Error(`admin sign-in refused: ${text}`);
        }
        await page.waitForTimeout(61_000);
    }
    throw new Error('admin sign-in still refused');
}

async function typeCode(page: Page, code: string): Promise<void> {
    // the step on screen (the wizard keeps the earlier step's input in the page, hidden)
    const field = page
        .locator('.fi-one-time-code-input-digit:visible')
        .locator(
            'xpath=ancestor::*[count(.//input[contains(@class,"fi-one-time-code-input-digit")])>=6][1]',
        )
        .first();
    // six one-digit boxes: empty every box of this field (a refused code stays in them)
    const digits = field.locator('input.fi-one-time-code-input-digit');
    for (let i = (await digits.count()) - 1; i >= 0; i--) {
        await digits.nth(i).fill('');
    }
    await digits.first().click();
    await page.keyboard.type(code);
    await expect(digits.last()).toHaveValue(code.at(-1)!);
}

async function newPanel(
    browser: Browser,
    qa: QA,
    origin: string,
): Promise<Page> {
    const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
    });
    watch(qa, context, origin);
    return context.newPage();
}

test('AD-01 AD-02 ST-01…ST-05 sign-in with the code, remembered device, a staff account', async ({
    page,
    browser,
    qa,
    baseURL,
}) => {
    test.setTimeout(600_000);
    qa.for('ar');
    const origin = new URL(baseURL!).origin;
    const owner = demoOwner();
    const tag = Date.now().toString(36);
    const staff = {
        email: `qa-staff-${tag}@demo.amoris.test`,
        password: `qa-staff-${tag}-pass`,
        name: `موظف الفحص ${tag}`,
    };
    const staffNoApp = {
        email: `qa-staff-noapp-${tag}@demo.amoris.test`,
        password: `qa-noapp-${tag}-pass`,
        name: `موظف بلا تطبيق ${tag}`,
    };
    let staffSecret = '';

    // ── the owner ───────────────────────────────────────────────────────────────────────────
    const ownerPanel = await newPanel(browser, qa, origin);
    await qa.case(
        'AD-01',
        async () => {
            await password(ownerPanel, owner.email, owner.password);
            await expect(
                ownerPanel.locator('input[autocomplete="one-time-code"]'),
            ).toBeVisible();
            // a wrong code is refused (one only: the panel e-mails the owner at 5)
            await typeCode(ownerPanel, '000000');
            await ownerPanel.keyboard.press('Enter');
            await expect(
                ownerPanel.locator('input[autocomplete="one-time-code"]'),
            ).toBeVisible();
            await expect(
                ownerPanel.getByText(/غير صحيح|غير صالح/).first(),
            ).toBeVisible();
            await expect(ownerPanel).not.toHaveURL(/\/admin$/);
            // the right one on a new challenge (the code boxes keep a refused code in the
            // component's state; a reload ends the challenge), after the panel's per-minute limit
            await ownerPanel.waitForTimeout(61_000);
            await password(ownerPanel, owner.email, owner.password);
            await expect(
                ownerPanel
                    .locator('input[autocomplete="one-time-code"]')
                    .first(),
            ).toBeVisible();
            await ownerPanel.getByLabel(/تذكّر هذا الجهاز/).check();
            await typeCode(ownerPanel, await freshCode(owner.totp));
            await ownerPanel.keyboard.press('Enter');
            await ownerPanel.waitForURL(/\/admin$/);
        },
        { on: ownerPanel },
    );

    await qa.case(
        'AD-02',
        async () => {
            await ownerPanel
                .getByRole('button', { name: 'قائمة المستخدم' })
                .click();
            await ownerPanel
                .getByRole('button', { name: 'تسجيل الخروج' })
                .or(ownerPanel.getByRole('menuitem', { name: 'تسجيل الخروج' }))
                .first()
                .click();
            await ownerPanel.waitForURL(/\/admin\/login$/);
            // same device: the password only
            await password(ownerPanel, owner.email, owner.password);
            await ownerPanel.waitForURL(/\/admin$/);
            // another device: the code is asked (not answered: no code is spent)
            const other = await newPanel(browser, qa, origin);
            await password(other, owner.email, owner.password);
            await expect(
                other.locator('input[autocomplete="one-time-code"]'),
            ).toBeVisible();
            await qa.shot(other, 'AD-02-other-device');
            await other.context().close();
        },
        { on: ownerPanel },
    );

    // the rest of the owner's work reuses the run's owner session (no more sign-in calls)
    await signInAdmin(page);

    await qa.case('ST-01', async () => {
        for (const [who, requireApp] of [
            [staff, true],
            [staffNoApp, false],
        ] as const) {
            await page.goto('/admin/admins/create');
            await page.getByRole('textbox', { name: 'الاسم*' }).fill(who.name);
            await page
                .getByRole('textbox', { name: 'البريد الإلكتروني*' })
                .fill(who.email);
            await page
                .getByRole('textbox', { name: 'كلمة المرور*' })
                .fill(who.password);
            const sw = page.getByRole('switch', {
                name: 'اشترط تطبيق المصادقة',
            });
            // on by default for a new staff account
            await expect(sw).toHaveAttribute('aria-checked', 'true');
            if (!requireApp) {
                await sw.click();
                await expect(sw).toHaveAttribute('aria-checked', 'false');
            }
            await page
                .getByRole('button', { name: 'إضافة', exact: true })
                .click();
            await page.waitForURL(/\/admin\/admins(\/\d+\/edit)?$/);
        }
        // found through the table's search (earlier runs' staff fill the first page)
        await page.goto('/admin/admins');
        await page
            .getByRole('searchbox', { name: 'بحث', exact: true })
            .fill(staff.email);
        await expect(
            page.locator('.fi-ta-row', { hasText: staff.email }),
        ).toHaveCount(1);
    });

    // ── the staff member, on their own device ─────────────────────────────────────────────────
    const staffPanel = await newPanel(browser, qa, origin);
    await qa.case(
        'ST-02',
        async () => {
            const asked = new Date(Date.now() - 2_000);
            await password(staffPanel, staff.email, staff.password);
            await staffPanel.waitForURL(/multi-factor-authentication\/set-up/);
            await staffPanel
                .getByRole('button', { name: /^(إعداد|متابعة)$/ })
                .first()
                .click();
            const modal = staffPanel.locator('.fi-modal-window:visible');
            await expect(modal).toBeVisible();
            // the code e-mailed to the staff member's own address
            const mail = await waitForMail(
                staff.email,
                /رمز تفعيل الدخول بخطوتين/,
                { after: asked, timeout: 60_000 },
            );
            const emailed = (mail.Text.match(/\b\d{6}\b/) ?? [])[0];
            expect(emailed, 'a 6-digit code in the e-mail').toBeTruthy();
            qa.pass(
                'EM-05',
                `arrived ${Math.round((new Date(mail.Created).getTime() - asked.getTime()) / 1000)} s after the sign-in`,
            );
            // without it, no app can be linked
            await typeCode(
                staffPanel,
                emailed === '000000' ? '111111' : '000000',
            );
            await modal.getByRole('button', { name: 'الخطوة التالية' }).click();
            await expect(
                modal.getByText(/الرمز غير صحيح/).first(),
            ).toBeVisible();
            await typeCode(staffPanel, emailed!);
            await modal.getByRole('button', { name: 'الخطوة التالية' }).click();
            // the app step: the secret written out, then a code from it
            await expect(
                modal.getByText('أو أدخل هذا الرمز يدوياً:'),
            ).toBeVisible();
            staffSecret = (await modal.innerText()).match(
                /\b[A-Z2-7]{16,64}\b/,
            )![0];
            await typeCode(staffPanel, await freshCode(staffSecret));
            await modal.getByLabel(/كلمة المرور الحالية/).fill(staff.password);
            await modal
                .getByRole('button', {
                    name: /الخطوة التالية|تفعيل تطبيق المصادقة/,
                })
                .last()
                .click();
            // the recovery codes to keep, then the last button turns the app on
            await expect(
                modal.getByText(/رموز الاسترداد/).first(),
            ).toBeVisible();
            await modal
                .getByRole('button', { name: 'تفعيل تطبيق المصادقة' })
                .click();
            await expect(staffPanel.getByText('مفعل').first()).toBeVisible();
            await staffPanel.getByRole('button', { name: 'متابعة' }).click();
            await staffPanel.waitForURL(/\/admin$/, { timeout: 20_000 });
        },
        { on: staffPanel },
    );

    await qa.case(
        'ST-03',
        async () => {
            // without the grant: no settings, no money on the dashboard
            const settings = await staffPanel.request.get(
                '/admin/settings/store',
            );
            expect(settings.status()).toBe(403);
            await staffPanel.goto('/admin');
            await expect(
                staffPanel.getByRole('link', { name: 'معلومات المتجر' }),
            ).toHaveCount(0);
            await expect(
                staffPanel.getByText(/الإيرادات|المبيعات/).first(),
            ).toHaveCount(0);
            // the owner grants «store settings»: the page opens
            await page.goto('/admin/admins');
            await page
                .getByRole('searchbox', { name: 'بحث', exact: true })
                .fill(staff.email);
            await page
                .locator('.fi-ta-row', { hasText: staff.email })
                .getByRole('link')
                .first()
                .click();
            await page.waitForURL(/\/admin\/admins\/\d+\/edit$/);
            await page
                .getByRole('checkbox', { name: 'تعديل إعدادات المتجر' })
                .check();
            await page
                .getByRole('button', { name: /^حفظ/ })
                .first()
                .click();
            await expect(page.getByText(/تم الحفظ|حُفظ/).first()).toBeVisible();
            await staffPanel.goto('/admin/settings/store');
            await expect(
                staffPanel.getByRole('heading', { level: 1 }),
            ).toBeVisible();
            expect(
                (
                    await staffPanel.request.get('/admin/settings/store')
                ).status(),
            ).toBe(200);
        },
        { on: staffPanel },
    );

    await qa.case(
        'ST-04',
        async () => {
            await page
                .getByRole('button', { name: 'تسجيل الخروج من كل الأجهزة' })
                .click();
            await page
                .locator('.fi-modal-window:visible')
                .getByRole('button', {
                    name: /^(تأكيد|تسجيل الخروج من كل الأجهزة)$/,
                })
                .click();
            await expect(
                page.getByText('تم: انتهى الدخول على الأجهزة الأخرى.').first(),
            ).toBeVisible();
            // the staff member's next page is the sign-in page
            await staffPanel.goto('/admin/orders');
            await staffPanel.waitForURL(/\/admin\/login$/);
            // and the app code is asked again
            await password(staffPanel, staff.email, staff.password);
            await expect(
                staffPanel.locator('input[autocomplete="one-time-code"]'),
            ).toBeVisible();
        },
        { on: staffPanel },
    );

    await qa.case('ST-05', async () => {
        const noApp = await newPanel(browser, qa, origin);
        await password(noApp, staffNoApp.email, staffNoApp.password);
        await noApp.waitForURL(/\/admin$/);
        await noApp.goto('/admin/profile');
        const email = noApp.getByRole('textbox', { name: /البريد الإلكتروني/ });
        await expect(email).toBeVisible();
        const locked =
            (await email.isDisabled()) ||
            (await email.getAttribute('readonly')) !== null;
        expect(locked, 'the e-mail is locked without an app').toBe(true);
        await expect(
            noApp.getByText(
                'فعّل تطبيق المصادقة أولاً لتغيير بريدك، أو اطلب ذلك من صاحب المتجر.',
            ),
        ).toBeVisible();
        await qa.shot(noApp, 'ST-05-profile');
        await noApp.context().close();
    });

    await ownerPanel.context().close();
    await staffPanel.context().close();
});
