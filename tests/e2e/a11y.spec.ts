import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { waitForInteractive } from './support/interactive';

// P09 accessibility gate: axe (WCAG 2.x A/AA + best practices) on every store page, Arabic and
// English, phone (390) and desktop (1440). Serious and critical violations fail the test; the
// moderate/minor ones are printed for the findings list. Signed-in pages use a customer
// registered by the test itself (the same flow as accounts.spec.ts).
//
// Data: the local demo catalog (`tuberose-satin` in stock, `desert-dusk` sold out, brand
// `amoris`, category `oud`).

const LOCALES = ['ar', 'en'] as const;
const VIEWPORTS = [
    { name: 'phone', width: 390, height: 844 },
    { name: 'desktop', width: 1440, height: 900 },
] as const;

const PUBLIC_PAGES = [
    '',
    '/collections/men',
    '/collections/women',
    '/collections/unisex',
    '/products',
    '/products?sort=price_asc',
    '/products/tuberose-satin',
    '/products/desert-dusk',
    '/offers',
    '/brands',
    '/brands/amoris',
    '/categories/oud',
    '/search',
    '/search?q=rose',
    '/cart',
    '/policies/returns',
    '/policies/privacy',
    '/login',
    '/register',
    '/forgot-password',
    '/products/no-such-perfume',
];

const ACCOUNT_PAGES = [
    '/cart',
    '/checkout',
    '/account',
    '/account/profile',
    '/account/orders',
    '/account/addresses',
    '/account/addresses/new',
    '/wishlist',
];

type Finding = {
    path: string;
    id: string;
    impact: string;
    help: string;
    nodes: string[];
};

async function scan(page: Page, path: string): Promise<Finding[]> {
    const results = await new AxeBuilder({ page })
        .withTags([
            'wcag2a',
            'wcag2aa',
            'wcag21a',
            'wcag21aa',
            'wcag22aa',
            'best-practice',
        ])
        .analyze();

    return results.violations.map((v) => ({
        path,
        id: v.id,
        impact: v.impact ?? 'unknown',
        help: v.help,
        nodes: v.nodes
            .slice(0, 5)
            .map(
                (n) =>
                    `${n.target.join(' ')} {${(n.failureSummary ?? '').replace(/\s+/g, ' ')}} ${n.html.slice(0, 300)}`,
            ),
    }));
}

async function visit(page: Page, url: string): Promise<void> {
    await page.goto(url);
    await waitForInteractive(page);
}

function report(title: string, findings: Finding[]): void {
    const blocking = findings.filter((f) =>
        ['serious', 'critical'].includes(f.impact),
    );

    for (const f of findings) {
        console.log(
            `[axe] ${title} ${f.impact} ${f.id} ${f.path} :: ${f.help} :: ${f.nodes.join(' | ')}`,
        );
    }

    expect(
        blocking,
        blocking
            .map((f) => `${f.impact} ${f.id} on ${f.path}: ${f.nodes[0]}`)
            .join('\n'),
    ).toEqual([]);
}

test.describe.configure({ mode: 'parallel' });
test.setTimeout(240_000);

for (const locale of LOCALES) {
    for (const vp of VIEWPORTS) {
        test.describe(`${locale} ${vp.name}`, () => {
            test.use({
                viewport: { width: vp.width, height: vp.height },
                // the film and the scroll story are skipped, so axe sees the resting page
                reducedMotion: 'reduce',
            });

            test('public pages: no serious or critical axe violations', async ({
                page,
            }) => {
                const findings: Finding[] = [];

                for (const path of PUBLIC_PAGES) {
                    const url = `/${locale}${path}`;
                    await visit(page, url);
                    findings.push(...(await scan(page, url)));
                }

                report(`${locale} ${vp.name}`, findings);
            });

            test('signed-in pages: no serious or critical axe violations', async ({
                page,
            }) => {
                const email = `p09-a11y-${locale}-${vp.name}-${Date.now()}@demo.amoris.test`;
                const password = 'p09-a11y-Pass-2026';

                await visit(page, '/ar/register');
                await page.getByLabel('الاسم').fill('زبون الفحص');
                await page.getByLabel('البريد الإلكتروني').fill(email);
                await page
                    .getByLabel('كلمة المرور', { exact: true })
                    .fill(password);
                await page.getByRole('button', { name: 'أنشئ الحساب' }).click();
                await page.waitForURL('**/ar/register/check-email');
                await visit(page, '/ar/login');
                await page.getByLabel('البريد الإلكتروني').fill(email);
                await page
                    .getByLabel('كلمة المرور', { exact: true })
                    .fill(password);
                await page.getByRole('button', { name: 'دخول' }).click();
                await page.waitForURL('**/ar/account');

                // one line in the cart, so the cart and checkout pages show their full layout
                await visit(page, '/ar/products/tuberose-satin');
                await page.locator('label', { hasText: /50/ }).first().click();
                await page
                    .getByRole('button', { name: 'أضف إلى السلة', exact: true })
                    .first()
                    .click();
                await expect(page.getByTestId('cart-count')).toHaveText('1');

                const findings: Finding[] = [];

                for (const path of ACCOUNT_PAGES) {
                    const url = `/${locale}${path}`;
                    await visit(page, url);
                    findings.push(...(await scan(page, url)));
                }

                report(`${locale} ${vp.name} signed-in`, findings);
            });
        });
    }
}

test('ar phone home with the film (full motion): no serious or critical axe violations', async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await visit(page, '/ar');
    report('ar phone full-motion home', await scan(page, '/ar (film)'));
});
