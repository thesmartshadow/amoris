import { appendFileSync, mkdirSync } from 'node:fs';
import { test as base, expect } from '@playwright/test';
import type { BrowserContext, Page, TestInfo } from '@playwright/test';

// P10a-QA recording: every UAT case a test covers runs inside `qa.case('CO-06', …)`. Each case
// leaves one line in storage/playwright/qa/records.jsonl (case, device, locale, pass/fail, the
// screenshot taken at its end, the error) — scripts/qa/report.mjs turns them into
// docs/QA-RUN-1.md. A failing case still throws, so the test stops there like any other.
//
// Hygiene: every test also records the console errors, uncaught page errors and 4xx/5xx
// responses of the store's own origin it saw (case "HY-CONSOLE" / "HY-HTTP"); a test that
// expects one (a 419, a 404) declares it with `qa.allowStatus`.

export type Locale = 'ar' | 'en';
export type Device = 'android' | 'iphone' | 'chrome' | 'safari' | 'firefox';

export const RECORDS = 'storage/playwright/qa/records.jsonl';
export const SHOTS = 'storage/playwright/qa/shots';

type Record = {
    case: string;
    device: Device;
    locale: Locale;
    status: 'pass' | 'fail';
    shot?: string;
    note?: string;
    error?: string;
    test: string;
    project: string;
};

function write(record: Record): void {
    mkdirSync('storage/playwright/qa', { recursive: true });
    appendFileSync(RECORDS, JSON.stringify(record) + '\n');
}

// Console lines that are not the store's errors, each with its reason:
const IGNORED: { line: RegExp; why: string }[] = [
    // Laravel Boost's browser logger: a require-dev package, active only with APP_ENV=local
    { line: /_boost\/browser-logs|Failed to send logs/, why: 'local dev tool' },
    // the crawl's deliberate 404 page (hygiene.qa.ts) logs its own status
    {
        line: /404 \(Not Found\) @ \S+\/qa-missing-page$/,
        why: 'deliberate 404',
    },
    // ED-06 takes the browser offline on purpose: the browser logs the request it could not send
    {
        line: /ERR_INTERNET_DISCONNECTED|WebKit encountered an internal error|NS_ERROR_OFFLINE/,
        why: 'the offline test',
    },
];
// WebKit reports a request or module import that a navigation cancelled as an error ("Load
// failed", "access control checks" on a same-origin URL, "Importing a module script failed").
// Kept apart (HY-NAVABORT, a note) — an import that really fails also shows as a 4xx/5xx.
// Also Filament's dashboard: leaving /admin before its lazy widgets load cuts their Livewire
// request and Alpine re-throws it as an object (WebKit/Firefox; an idle dashboard logs none).
export const NAV_ABORT =
    /Load failed|due to access control checks|Importing a module script failed|error loading dynamically imported module|cancelled|NS_BINDING_ABORTED|\[object Object\] @ \/admin|Object \{ expression, el, errors/i;

class Hygiene {
    consoleErrors: string[] = [];
    navAborts: string[] = [];
    httpErrors: string[] = [];
    allowed: { status: number; url: RegExp }[] = [];

    private add(line: string): void {
        if (IGNORED.some((i) => i.line.test(line))) {
            return;
        }
        (NAV_ABORT.test(line) ? this.navAborts : this.consoleErrors).push(line);
    }

    constructor(context: BrowserContext, origin: string) {
        context.on('console', (message) => {
            if (message.type() === 'error') {
                this.add(`${message.text()} @ ${message.location().url}`);
            }
        });
        context.on('weberror', (error) => {
            const where = error.page()?.url().replace(origin, '') ?? '?';
            const stack = (error.error().stack ?? '')
                .split('\n')
                .slice(0, 2)
                .join(' / ');
            this.add(
                `uncaught: ${error.error().message} @ ${where}${stack ? ` [${stack.slice(0, 160)}]` : ''}`,
            );
        });
        context.on('response', (response) => {
            const url = response.url();
            if (!url.startsWith(origin) || response.status() < 400) {
                return;
            }
            const status = response.status();
            if (
                this.allowed.some((a) => a.status === status && a.url.test(url))
            ) {
                return;
            }
            this.httpErrors.push(
                `${status} ${response.request().method()} ${url.replace(origin, '')}`,
            );
        });
    }
}

export class QA {
    locale: Locale = 'ar';
    readonly device: Device;

    constructor(
        private readonly page: Page,
        private readonly info: TestInfo,
        readonly hygiene: Hygiene,
    ) {
        this.device = (info.project.metadata?.device ?? 'chrome') as Device;
    }

    for(locale: Locale): this {
        this.locale = locale;
        return this;
    }

    /** Runs one UAT case: records pass/fail with a screenshot of `on` (default: the test's page). */
    async case(
        id: string,
        body: () => Promise<void>,
        { on, note }: { on?: Page; note?: string } = {},
    ): Promise<void> {
        await base.step(id, async () => {
            const target = on ?? this.page;
            try {
                await body();
            } catch (error) {
                const shot = await this.shot(target, `${id}-FAIL`);
                write({
                    ...this.base(id),
                    status: 'fail',
                    shot,
                    note,
                    error: String((error as Error).message ?? error)
                        .replace(
                            new RegExp(
                                `${String.fromCharCode(27)}\\[[0-9;]*m`,
                                'g',
                            ),
                            '',
                        ) // ANSI colours
                        .split('\n')
                        .slice(0, 14)
                        .join(' ')
                        .slice(0, 1200),
                });
                throw error;
            }
            const shot = await this.shot(target, id);
            write({ ...this.base(id), status: 'pass', shot, note });
        });
    }

    /** A case already proven elsewhere in the test (e.g. an e-mail read later). */
    pass(id: string, note?: string): void {
        write({ ...this.base(id), status: 'pass', note });
    }

    allowStatus(status: number, url: RegExp): void {
        this.hygiene.allowed.push({ status, url });
    }

    async shot(target: Page, name: string): Promise<string | undefined> {
        if (target.isClosed()) {
            return undefined;
        }
        const path = `${SHOTS}/${this.device}-${this.locale}/${name}.jpg`;
        try {
            await target.screenshot({
                path,
                type: 'jpeg',
                quality: 55,
                timeout: 10_000,
            });
            return path;
        } catch {
            return undefined;
        }
    }

    private base(id: string) {
        return {
            case: id,
            device: this.device,
            locale: this.locale,
            test: this.info.title,
            project: this.info.project.name,
        };
    }

    /** Called by the fixture after the test: one hygiene line per test that saw something. */
    flushHygiene(): void {
        const base = this.base('');
        const { consoleErrors, httpErrors, navAborts } = this.hygiene;
        if (navAborts.length) {
            write({
                ...base,
                case: 'HY-NAVABORT',
                status: 'pass',
                note: [...new Set(navAborts)].slice(0, 4).join(' | '),
            });
        }
        write({
            ...base,
            case: 'HY-CONSOLE',
            status: consoleErrors.length ? 'fail' : 'pass',
            error: consoleErrors.length
                ? [...new Set(consoleErrors)].slice(0, 8).join(' | ')
                : undefined,
        });
        write({
            ...base,
            case: 'HY-HTTP',
            status: httpErrors.length ? 'fail' : 'pass',
            error: httpErrors.length
                ? [...new Set(httpErrors)].slice(0, 8).join(' | ')
                : undefined,
        });
    }
}

export const test = base.extend<{ qa: QA }>({
    qa: async ({ page, context, baseURL }, use, info) => {
        const qa = new QA(
            page,
            info,
            new Hygiene(context, new URL(baseURL!).origin),
        );
        await use(qa);
        qa.flushHygiene();
    },
});

export { expect };

/** The other browser context a test opens (a second shopper, the admin) is watched too. */
export function watch(qa: QA, context: BrowserContext, origin: string): void {
    const h = new Hygiene(context, origin);
    h.allowed = qa.hygiene.allowed;
    h.consoleErrors = qa.hygiene.consoleErrors;
    h.navAborts = qa.hygiene.navAborts;
    h.httpErrors = qa.hygiene.httpErrors;
}

export const LOCALES: Locale[] = ['ar', 'en'];

/** The QA customers made by scripts/qa/prepare.sh (verified, known password). */
export function customer(
    device: Device,
    locale: Locale,
    role: 'shop' | 'acct' | 'cart' | 'edge' | 'kbd' | 'hyd',
): { email: string; password: string; name: string } {
    return {
        email: `qa-${role}-${device}-${locale}@example.test`,
        password: 'qa-run-password-1',
        name: locale === 'ar' ? 'زبون الفحص' : 'QA Shopper',
    };
}

/** The device of the running project, for another context opened by a test. */
export function deviceOptions(
    use: import('@playwright/test').PlaywrightTestOptions,
    baseURL: string,
): import('@playwright/test').BrowserContextOptions {
    const {
        viewport,
        userAgent,
        deviceScaleFactor,
        isMobile,
        hasTouch,
        locale,
        screen,
    } = use;
    return {
        viewport,
        userAgent,
        deviceScaleFactor,
        isMobile,
        hasTouch,
        locale,
        screen,
        baseURL,
    };
}

/**
 * The store allows 3 registrations a minute per address and every device registers at once:
 * each registration POST takes the next 21 s slot, shared by all workers through a lock
 * directory (mkdir is atomic). The limit itself is never raised.
 */
export async function registrationSlot(): Promise<void> {
    const { mkdirSync, rmdirSync, readFileSync, writeFileSync, existsSync } =
        await import('node:fs');
    const lock = 'storage/playwright/qa/.register-lock';
    const last = 'storage/playwright/qa/.register-last';
    for (;;) {
        try {
            mkdirSync(lock);
            break;
        } catch {
            await new Promise((r) => setTimeout(r, 250));
        }
    }
    try {
        const previous = existsSync(last)
            ? Number(readFileSync(last, 'utf8'))
            : 0;
        const wait = previous + 21_000 - Date.now();
        if (wait > 0) {
            await new Promise((r) => setTimeout(r, wait));
        }
        writeFileSync(last, String(Date.now()));
    } finally {
        rmdirSync(lock);
    }
}
