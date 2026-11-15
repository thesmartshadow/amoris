import { existsSync, readFileSync } from 'node:fs';

import { expect, test, type Page } from '@playwright/test';

// P03 admin panel screenshots (Arabic). Needs the local demo data:
//   docker compose exec -T app php artisan db:seed --class=AdminDemoSeeder
// then: docker compose run --rm playwright npx playwright test --config playwright.screens.config.ts p03
const demoFile = 'storage/playwright/admin-demo.json';

function demo(): { email: string; password: string } {
    return JSON.parse(readFileSync(demoFile, 'utf8')) as {
        email: string;
        password: string;
    };
}

const out = 'docs/design/screens/p03';

async function signIn(page: Page): Promise<void> {
    await page.goto('/admin/login');
    await page.locator('input[type="email"]').fill(demo().email);
    await page.locator('input[type="password"]').fill(demo().password);
    await page.locator('form button[type="submit"]').click();
    await page.waitForURL('**/admin');
}

async function shot(page: Page, name: string, fullPage = true): Promise<void> {
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${out}/${name}.png`, fullPage });
}

test.describe.configure({ mode: 'serial' });

test.beforeEach(() => {
    test.skip(
        !existsSync(demoFile),
        'run: docker compose exec -T app php artisan db:seed --class=AdminDemoSeeder',
    );
});

test('p03 admin screens (ar)', async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');

    await shot(page, 'dashboard-ar-1440');

    await page.goto('/admin/products');
    await shot(page, 'products-ar-1440', false);
    await page
        .locator('table tbody tr')
        .first()
        .getByRole('link')
        .first()
        .click();
    await page.waitForURL(/\/admin\/products\/\d+/);
    const productUrl = page.url().replace(/\/edit$/, '');
    await page.goto(`${productUrl}/edit`);
    await page.mouse.wheel(0, 3000);
    await expect(page.getByText('رمز المنتج (SKU)').first()).toBeVisible();
    await page.mouse.wheel(0, -3000);
    await shot(page, 'product-edit-ar-1440');

    await page.goto(productUrl);
    // Relation managers load lazily when they scroll into view.
    await page
        .getByRole('tab', { name: 'الأحجام والأسعار' })
        .scrollIntoViewIfNeeded();
    await page.mouse.wheel(0, 2000);
    await page.getByRole('button', { name: 'تعديل المخزون' }).first().click();
    await expect(page.getByText('المخزون الحالي:')).toBeVisible();
    await page
        .getByRole('spinbutton', { name: 'التغيير في الكمية' })
        .fill('-2');
    await shot(page, 'stock-adjust-ar-1440', false);
    await page.keyboard.press('Escape');

    await page.goto('/admin/orders');
    await shot(page, 'orders-ar-1440', false);
    await page.goto('/admin/orders/1');
    await shot(page, 'order-view-ar-1440');

    await page.goto('/admin/settings/commerce');
    await shot(page, 'settings-commerce-ar-1440');
    await page.goto('/admin/settings/orders');
    await shot(page, 'settings-orders-ar-1440');

    await page.goto('/admin/home-sections');
    await shot(page, 'home-sections-ar-1440', false);
    await page
        .locator('table tbody tr')
        .first()
        .getByRole('link')
        .first()
        .click();
    await page.waitForURL(/\/admin\/home-sections\/\d+\/edit/);
    await shot(page, 'home-section-hero-ar-1440');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/admin');
    await shot(page, 'dashboard-ar-390');
    await page.goto('/admin/orders/1');
    await shot(page, 'order-view-ar-390');

    expect(errors).toEqual([]);
});

test('p03 admin screens (en switch)', async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page);
    await page.getByRole('button', { name: 'English' }).click();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');

    await shot(page, 'dashboard-en-1440');

    await page.goto('/admin/products');
    await page
        .locator('table tbody tr')
        .first()
        .getByRole('link')
        .first()
        .click();
    await page.waitForURL(/\/admin\/products\/\d+/);
    await page.goto(`${page.url().replace(/\/edit$/, '')}/edit`);
    await page.mouse.wheel(0, 3000);
    await expect(page.getByText('SKU').first()).toBeVisible();
    await page.mouse.wheel(0, -3000);
    await shot(page, 'product-edit-en-1440');

    await page.goto('/admin/orders/2');
    await shot(page, 'order-view-en-1440');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/admin');
    await shot(page, 'dashboard-en-390');

    expect(errors).toEqual([]);
});
