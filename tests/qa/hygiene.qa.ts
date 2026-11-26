import type { Page } from '@playwright/test';
import { signInAdmin } from '../e2e/support/admin';
import { LOCALES, NAV_ABORT, customer, expect, test } from './support/qa';
import { signIn, waitForInteractive } from './support/store';

// P10a-QA hygiene: every storefront page (the sitemap's, the account's, sign-in/up, cart,
// checkout, policies, a 404) on every device in both languages — no console error, no 4xx/5xx
// from the store's origin (the 404 page's own status excepted). On desktop Chrome, every admin
// list page too. Recorded as HY-CRAWL per device and language, with the offending pages.

type Finding = { page: string; what: string };

// WebKit's navigation-cancel lines (support/qa.ts NAV_ABORT), kept apart as a note
const aborts: Finding[] = [];

async function crawl(
    page: Page,
    paths: string[],
    findings: Finding[],
    interactive = true,
): Promise<void> {
    const origin = new URL(
        page.url() === 'about:blank' ? 'http://localhost:8080' : page.url(),
    ).origin;
    let current = '';
    const onConsole = (m: import('@playwright/test').ConsoleMessage) => {
        if (
            m.type() !== 'error' ||
            /_boost\/browser-logs|Failed to send logs/.test(m.text())
        ) {
            return;
        }
        // the deliberate 404 page logs its own status
        if (current.endsWith('/qa-missing-page') && /404/.test(m.text())) {
            return;
        }
        (NAV_ABORT.test(m.text()) ? aborts : findings).push({
            page: current,
            what: `console: ${m.text().slice(0, 160)}`,
        });
    };
    const onError = (e: Error) =>
        (NAV_ABORT.test(e.message) ? aborts : findings).push({
            page: current,
            what: `uncaught: ${e.message.slice(0, 160)}`,
        });
    const onResponse = (r: import('@playwright/test').Response) => {
        const url = r.url();
        if (
            r.status() >= 400 &&
            url.startsWith(origin) &&
            !(r.status() === 404 && url.endsWith('/qa-missing-page'))
        ) {
            findings.push({
                page: current,
                what: `${r.status()} ${url.replace(origin, '')}`,
            });
        }
    };
    page.on('console', onConsole);
    page.on('pageerror', onError);
    page.on('response', onResponse);
    for (const path of paths) {
        current = path;
        const res = await page.goto(path);
        if (
            interactive &&
            res &&
            res.status() < 400 &&
            !path.startsWith('/admin')
        ) {
            await waitForInteractive(page).catch(() =>
                findings.push({ page: path, what: 'never hydrated' }),
            );
        } else {
            await page.waitForLoadState('load');
        }
        await page.waitForTimeout(250);
    }
    page.off('console', onConsole);
    page.off('pageerror', onError);
    page.off('response', onResponse);
}

for (const locale of LOCALES) {
    test(`HY-CRAWL every page, no console error, no 4xx/5xx (${locale})`, async ({
        page,
        request,
        qa,
    }) => {
        test.setTimeout(600_000);
        qa.for(locale);
        // NAV-ABORT-like WebKit noise on fast page changes is not a finding of the store
        qa.allowStatus(404, /qa-missing-page$/);
        const sitemap = await (await request.get('/sitemap.xml')).text();
        const fromSitemap = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)]
            .map((m) => new URL(m[1]).pathname)
            .filter((p) => p.startsWith(`/${locale}`));
        const guest = [
            ...new Set([
                ...fromSitemap,
                `/${locale}/products?sort=price_asc&stock=1`,
                `/${locale}/search?q=${locale === 'ar' ? 'عود' : 'oud'}`,
                `/${locale}/cart`,
                `/${locale}/login`,
                `/${locale}/register`,
                `/${locale}/forgot-password`,
                `/${locale}/wishlist/sign-in`,
                `/${locale}/policies/privacy`,
                `/${locale}/qa-missing-page`,
            ]),
        ];
        const findings: Finding[] = [];
        aborts.length = 0;
        await qa.case(
            'HY-CRAWL',
            async () => {
                await crawl(page, guest, findings);
                await signIn(page, locale, customer(qa.device, locale, 'shop'));
                await crawl(
                    page,
                    [
                        `/${locale}/account`,
                        `/${locale}/account/orders`,
                        `/${locale}/account/addresses`,
                        `/${locale}/account/addresses/new`,
                        `/${locale}/account/profile`,
                        `/${locale}/wishlist`,
                        `/${locale}/checkout`,
                    ],
                    findings,
                );
                if (qa.device === 'chrome' && locale === 'ar') {
                    await signInAdmin(page);
                    await crawl(
                        page,
                        [
                            '/admin',
                            '/admin/orders',
                            '/admin/products',
                            '/admin/products/create',
                            '/admin/brands',
                            '/admin/categories',
                            '/admin/governorates',
                            '/admin/home-sections',
                            '/admin/banners',
                            '/admin/customers',
                            '/admin/admins',
                            '/admin/admins/audit',
                            '/admin/staff-permissions',
                            '/admin/profile',
                            ...[
                                'store',
                                'commerce',
                                'delivery',
                                'orders',
                                'accounts',
                                'catalog',
                                'display',
                                'experience',
                                'announcement',
                                'policies',
                                'seo',
                                'audit',
                            ].map((s) => `/admin/settings/${s}`),
                        ],
                        findings,
                        false,
                    );
                }
                expect(findings, `${guest.length + 7} pages`).toEqual([]);
            },
            {
                note: `${guest.length} guest pages + 7 account pages${qa.device === 'chrome' && locale === 'ar' ? ' + 26 admin pages' : ''}`,
            },
        );
        if (aborts.length) {
            qa.pass(
                'HY-NAVABORT',
                aborts
                    .slice(0, 4)
                    .map((a) => `${a.page}: ${a.what}`)
                    .join(' | '),
            );
        }
    });
}
