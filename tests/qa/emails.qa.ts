import { expect, test } from './support/qa';
import type { Mail, MailSummary } from './support/mailpit';
import { message } from './support/mailpit';

// P10a-QA: every e-mail the run made, read back from Mailpit — rendered in the right language
// and direction, no untranslated key or placeholder, absolute links to the store, the store as
// the sender, Mailpit's HTML compatibility score; each shown at phone and desktop width.
// "Inbox, not spam" in Gmail/Outlook cannot be judged locally (hand check on the real server).

const MAILPIT = process.env.MAILPIT_URL ?? 'http://localhost:8025';

const kinds: {
    id: string;
    subject: RegExp;
    locale: 'ar' | 'en';
    uat: string;
}[] = [
    {
        id: 'verify-ar',
        subject: /^أكّد بريدك الإلكتروني$/,
        locale: 'ar',
        uat: 'EM-03',
    },
    {
        id: 'verify-en',
        subject: /^Confirm your email$/,
        locale: 'en',
        uat: 'EM-03',
    },
    {
        id: 'reset-ar',
        subject: /^تغيير كلمة المرور$/,
        locale: 'ar',
        uat: 'EM-04',
    },
    {
        id: 'reset-en',
        subject: /^Reset your password$/,
        locale: 'en',
        uat: 'EM-04',
    },
    { id: 'order-ar', subject: /^وصلنا طلبك /, locale: 'ar', uat: 'EM-01' },
    {
        id: 'order-en',
        subject: /^We received your order /,
        locale: 'en',
        uat: 'EM-06',
    },
    {
        id: 'new-order-alert',
        subject: /^طلب جديد /,
        locale: 'ar',
        uat: 'EM-02',
    },
    {
        id: 'mfa-code',
        subject: /رمز تفعيل الدخول بخطوتين/,
        locale: 'ar',
        uat: 'EM-05',
    },
    {
        id: 'security-notice',
        subject: /^أمان لوحة أموريس/,
        locale: 'ar',
        uat: 'EM-ALERT',
    },
    { id: 'ops-alert', subject: /^خادم أموريس/, locale: 'ar', uat: 'EM-ALERT' },
];

async function all(): Promise<MailSummary[]> {
    const res = await fetch(`${MAILPIT}/api/v1/messages?limit=500`);
    return ((await res.json()) as { messages: MailSummary[] }).messages ?? [];
}

test('EM rendering of every e-mail kind, Arabic and English', async ({
    page,
    qa,
}) => {
    test.setTimeout(300_000);
    const list = await all();
    const failed: string[] = [];
    for (const kind of kinds) {
        qa.for(kind.locale);
        const found = list.find((m) => kind.subject.test(m.Subject));
        await qa
            .case(
                `EM-RENDER-${kind.id}`,
                async () => {
                    expect(
                        found,
                        `a "${kind.id}" e-mail in Mailpit (${list.length} messages)`,
                    ).toBeTruthy();
                    const mail: Mail = await message(found!.ID);
                    expect(mail.From.Name).toMatch(/أموريس|AMORIS/);
                    expect(mail.HTML).toMatch(
                        new RegExp(`<html[^>]*lang="${kind.locale}"`),
                    );
                    expect(mail.HTML).toMatch(
                        new RegExp(
                            `dir="${kind.locale === 'ar' ? 'rtl' : 'ltr'}"`,
                        ),
                    );
                    const text = mail.Text;
                    expect(text, 'an untranslated key').not.toMatch(
                        /\b(store|mail|admin|ops|auth|passwords)\.[a-z_]+(\.[a-z_]+)?\b/,
                    );
                    expect(text, 'a placeholder left').not.toMatch(
                        /(^|\s):[a-z_]{3,}\b/m,
                    );
                    if (kind.locale === 'en') {
                        const arabic = text
                            .split('\n')
                            .filter(
                                (l) => /[؀-ۿ]{3,}/.test(l) && !/أموريس/.test(l),
                            );
                        expect(arabic, 'Arabic in an English e-mail').toEqual(
                            [],
                        );
                    }
                    for (const href of [
                        ...mail.HTML.matchAll(/href="([^"]+)"/g),
                    ].map((m) => m[1])) {
                        if (/^(mailto|tel):/.test(href)) {
                            continue;
                        }
                        expect(href, 'an absolute store link').toMatch(
                            /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//,
                        );
                    }
                    const check = await fetch(
                        `${MAILPIT}/api/v1/message/${found!.ID}/html-check`,
                    )
                        .then((r) => r.json())
                        .catch(() => null);
                    const score = check?.Total?.Supported ?? null;
                    // rendered at phone and desktop width
                    for (const width of [390, 1440]) {
                        await page.setViewportSize({ width, height: 900 });
                        await page.setContent(mail.HTML, { waitUntil: 'load' });
                        const dir = await page.evaluate(
                            () =>
                                getComputedStyle(
                                    document.body.querySelector(
                                        'table, div, p',
                                    ) ?? document.body,
                                ).direction,
                        );
                        expect(dir).toBe(kind.locale === 'ar' ? 'rtl' : 'ltr');
                        const overflow = await page.evaluate(
                            () =>
                                document.documentElement.scrollWidth -
                                document.documentElement.clientWidth,
                        );
                        expect(
                            overflow,
                            `sideways scroll at ${width}`,
                        ).toBeLessThanOrEqual(2);
                        await qa.shot(page, `EM-RENDER-${kind.id}-${width}`);
                    }
                    if (kind.uat.startsWith('EM-0')) {
                        qa.pass(kind.uat, `rendered: ${kind.id}`);
                    }
                    if (score !== null) {
                        qa.pass(
                            `EM-SCORE-${kind.id}`,
                            `Mailpit HTML check: ${Number(score).toFixed(1)} % supported`,
                        );
                    }
                },
                { note: found ? `"${found.Subject}"` : undefined },
            )
            .catch(() => failed.push(kind.id));
    }
    expect(failed, 'e-mail kinds that failed').toEqual([]);
});
