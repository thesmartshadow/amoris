import { expect, test } from '@playwright/test';
import { waitForInteractive } from './support/interactive';

// P08: what a customer types before the page has hydrated is kept (components/store/ui/field
// useKeepTypedValue). The app script is held until the email is typed into the server-rendered
// form, so the typing happens before hydration every time.
test('an email typed before hydration is still sent', async ({ page }) => {
    let release: () => void = () => undefined;
    const typed = new Promise<void>((resolve) => (release = resolve));
    await page.route(/\/build\/assets\/app-[^/]+\.js$/, async (route) => {
        await typed;
        await route.continue();
    });

    await page.goto('/ar/login', { waitUntil: 'commit' });
    const email = page.getByLabel('البريد الإلكتروني');
    await email.fill('nobody@demo.amoris.test');
    release();
    await waitForInteractive(page);

    await page
        .getByLabel('كلمة المرور', { exact: true })
        .fill('not-the-password');
    await page.getByRole('button', { name: 'دخول' }).click();

    // the server got the email: wrong credentials, not "the email is required"
    await expect(
        page.getByText('البريد الإلكتروني أو كلمة المرور غير صحيحة.'),
    ).toBeVisible();
    await expect(email).toHaveValue('nobody@demo.amoris.test');
});
