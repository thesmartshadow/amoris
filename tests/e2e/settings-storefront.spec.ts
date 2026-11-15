import { existsSync, readFileSync } from 'node:fs';

import { expect, test, type Page } from '@playwright/test';

// P04: the owner's settings visibly drive the storefront. Changes digits, the announcement,
// the motion level and the 3D switch in the admin panel, checks the store page, then puts
// every setting back (finally). Needs the local demo owner:
//   docker compose exec -T app php artisan db:seed --class=AdminDemoSeeder
const demoFile = 'storage/playwright/admin-demo.json';
const ANNOUNCEMENT = 'توصيل مجاني لطلبات بابل هذا الأسبوع';
const ANNOUNCEMENT_EN = 'Free delivery in Babil this week';

function demo(): { email: string; password: string } {
    return JSON.parse(readFileSync(demoFile, 'utf8')) as {
        email: string;
        password: string;
    };
}

async function signIn(page: Page): Promise<void> {
    await page.goto('/admin/login');
    await page.locator('input[type="email"]').fill(demo().email);
    await page.locator('input[type="password"]').fill(demo().password);
    await page.locator('form button[type="submit"]').click();
    await page.waitForURL('**/admin');
}

async function save(page: Page): Promise<void> {
    await page.getByRole('button', { name: 'حفظ التغييرات' }).click();
    await expect(page.getByText('تم الحفظ').first()).toBeVisible();
}

async function setToggle(page: Page, label: string, on: boolean) {
    const toggle = page.getByRole('switch', { name: label });
    if ((await toggle.getAttribute('aria-checked')) !== String(on)) {
        await toggle.click();
    }
}

type Choice = {
    digits: 'أرقام لاتينية (123)' | 'أرقام عربية (١٢٣)';
    motion: 'كاملة' | 'مخففة';
    threeD: boolean;
    announcement: boolean;
};

async function apply(page: Page, choice: Choice): Promise<void> {
    await page.goto('/admin/settings/display');
    await page.getByLabel(choice.digits).check();
    await save(page);

    await page.goto('/admin/settings/experience');
    await setToggle(
        page,
        'تفعيل المشهد ثلاثي الأبعاد في الرئيسية',
        choice.threeD,
    );
    await page.getByLabel(choice.motion, { exact: true }).check();
    await save(page);

    await page.goto('/admin/settings/announcement');
    await setToggle(page, 'إظهار الشريط', choice.announcement);
    if (choice.announcement) {
        // required in both languages while the bar is on
        await page.getByRole('tab', { name: 'العربية' }).click();
        await page
            .getByRole('textbox', { name: /نص الشريط/ })
            .fill(ANNOUNCEMENT);
        await page.getByRole('tab', { name: 'الإنجليزية' }).click();
        await page
            .getByRole('textbox', { name: /نص الشريط/ })
            .fill(ANNOUNCEMENT_EN);
    }
    await save(page);
}

const defaults: Choice = {
    digits: 'أرقام لاتينية (123)',
    motion: 'كاملة',
    threeD: true,
    announcement: false,
};

test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });

test.beforeEach(() => {
    test.skip(
        !existsSync(demoFile),
        'run: docker compose exec -T app php artisan db:seed --class=AdminDemoSeeder',
    );
});

test('settings changed in the admin show on the storefront', async ({
    page,
}) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page);

    try {
        await apply(page, {
            digits: 'أرقام عربية (١٢٣)',
            motion: 'مخففة',
            threeD: false,
            announcement: true,
        });

        await page.goto('/ar');
        // digits + currency label in every price
        await expect(page.locator('.price').first()).toHaveText(
            /^[٠-٩٬]+ د\.ع$/,
        );
        // the announcement bar, in the owner's words
        await expect(page.getByTestId('announcement')).toContainText(
            ANNOUNCEMENT,
        );
        // the site-wide motion level reaches the motion gate, and 3D off = no canvas
        await expect(page.locator('html')).toHaveAttribute(
            'data-motion',
            'reduced',
        );
        await page.waitForTimeout(2000);
        await expect(page.locator('[data-night-canvas]')).toHaveCount(0);
        // and no film decided before paint
        expect(
            await page.evaluate(() => document.documentElement.dataset.night),
        ).toBeUndefined();

        // English keeps Latin digits whatever the Arabic setting
        await page.goto('/en');
        await expect(page.locator('.price').first()).toHaveText(
            /^IQD [0-9,]+$/,
        );
        await expect(page.getByTestId('announcement')).toContainText(
            ANNOUNCEMENT_EN,
        );
    } finally {
        await apply(page, defaults);
    }

    await page.goto('/ar');
    await expect(page.locator('.price').first()).toHaveText(/^[0-9,]+ د\.ع$/);
    await expect(page.getByTestId('announcement')).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'full');
});
