import { expect, test } from '@playwright/test';
import { waitForInteractive } from './support/interactive';

const homes = [
    {
        locale: 'ar',
        dir: 'rtl',
        heading: 'عطور أصلية من دور عالمية، في بابل',
    },
    {
        locale: 'en',
        dir: 'ltr',
        heading: 'Original perfumes from world houses, in Babil',
    },
] as const;

for (const { locale, dir, heading } of homes) {
    test(`${locale} home renders ${dir} and hydrates without errors`, async ({
        page,
    }) => {
        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(error.message));

        const response = await page.goto(`/${locale}`);

        expect(response?.status()).toBe(200);
        await expect(page.locator('html')).toHaveAttribute('lang', locale);
        await expect(page.locator('html')).toHaveAttribute('dir', dir);
        await expect(page.locator('h1').first()).toHaveText(heading);
        // P08: networkidle can resolve before the after-paint JS starts; wait for React instead
        await waitForInteractive(page);
        // Client-side Inertia booted (not just the SSR HTML).
        await expect
            .poll(() =>
                page.evaluate(
                    () =>
                        (
                            window.history.state as {
                                page?: { component?: string };
                            } | null
                        )?.page?.component,
                ),
            )
            .toBe('store/home');
        expect(errors).toEqual([]);
    });
}

test('root redirects to the arabic home', async ({ page }) => {
    await page.goto('/');

    await expect(page).toHaveURL(/\/ar$/);
});

test('admin login page is reachable', async ({ page }) => {
    await page.goto('/admin/login');

    await expect(page.locator('input[type="email"]')).toBeVisible();
});

test('home is server-side rendered (no JavaScript)', async ({ request }) => {
    for (const { locale, dir, heading } of homes) {
        const body = await (await request.get(`/${locale}`)).text();

        expect(body).toContain(`<html lang="${locale}" dir="${dir}"`);
        expect(body).toContain(heading);
    }
});
