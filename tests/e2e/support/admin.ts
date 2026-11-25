import { createHmac } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { expect } from '@playwright/test';
import type { BrowserContext, Locator, Page } from '@playwright/test';

// P09: the demo owner (AdminDemoSeeder, local only) must use an authenticator app like every
// owner. Its random TOTP secret is written next to the password in
// storage/playwright/admin-demo.json; the code is computed here (RFC 6238, SHA-1, 30 s, 6 digits)
// with node:crypto, no extra dependency.

export type DemoOwner = { email: string; password: string; totp: string };

export function demoOwner(): DemoOwner {
    return JSON.parse(
        readFileSync('storage/playwright/admin-demo.json', 'utf8'),
    ) as DemoOwner;
}

function base32(secret: string): Buffer {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    let bits = '';
    for (const c of secret.replace(/=+$/, '').toUpperCase()) {
        const v = alphabet.indexOf(c);
        if (v < 0) throw new Error('invalid base32 secret');
        bits += v.toString(2).padStart(5, '0');
    }
    const bytes: number[] = [];
    for (let i = 0; i + 8 <= bits.length; i += 8) {
        bytes.push(parseInt(bits.slice(i, i + 8), 2));
    }
    return Buffer.from(bytes);
}

export function totp(secret: string, at = Date.now()): string {
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(Math.floor(at / 1000 / 30)));
    const hmac = createHmac('sha1', base32(secret)).update(counter).digest();
    const offset = hmac[hmac.length - 1] & 0xf;
    const code = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
    return code.toString().padStart(6, '0');
}

export const ADMIN_STATE = 'storage/playwright/.auth/admin.json';
const LAST_STEP = 'storage/playwright/.auth/totp-step';

/** The 30 s TOTP step a moment falls in. */
const totpStep = (at = Date.now()) => Math.floor(at / 30_000);

/** Email + password: the page then shows the authenticator challenge (answered or not). */
export async function submitAdminPassword(page: Page): Promise<void> {
    const owner = demoOwner();
    await page.goto('/admin/login');
    await page.locator('input[type="email"]').fill(owner.email);
    await page.locator('input[type="password"]').fill(owner.password);
    await page.locator('form button[type="submit"]').click();
    await arrived(page, page.locator('input[autocomplete="one-time-code"]'));
}

/**
 * Waits for `next`, or fails at once with the panel's refusal: Filament allows 5 sign-in calls a
 * minute per address (a code sign-in is two), and says so in a danger notification.
 */
async function arrived(page: Page, next: Locator): Promise<void> {
    const refusal = page.locator('.fi-no-notification-title');
    await expect(next.or(refusal).first()).toBeVisible({ timeout: 15_000 });
    if (await refusal.isVisible()) {
        throw new Error(
            `admin sign-in refused: ${(await page.locator('.fi-no-notification').first().innerText()).replace(/\s+/g, ' ')}`,
        );
    }
}

/**
 * Password, then the authenticator code — only the admin-setup project, once per run. Filament
 * accepts a code once per 30 s step, and the panel counts every refused code against the account
 * (owners e-mailed at 5, the account locked at 10 an hour), so the step used is recorded and a
 * new sign-in waits for a later step (only when runs start within 30 s of each other). No retry.
 */
export async function signInAdminWithCode(page: Page): Promise<void> {
    const owner = demoOwner();
    const last = existsSync(LAST_STEP)
        ? Number(readFileSync(LAST_STEP, 'utf8'))
        : 0;
    await expect
        .poll(() => totpStep(), { timeout: 35_000, intervals: [1_000] })
        .toBeGreaterThan(last);

    await submitAdminPassword(page);
    const step = totpStep();
    mkdirSync(dirname(LAST_STEP), { recursive: true });
    // recorded before it is sent: even a refused code is never tried again
    writeFileSync(LAST_STEP, String(step));
    await page.locator('input[autocomplete="one-time-code"]').click();
    await page.keyboard.type(totp(owner.totp, step * 30_000));
    // the challenge form has two submit buttons (confirm, use a recovery code): Enter confirms
    await page.keyboard.press('Enter');
    const refusal = page.locator('.fi-no-notification-title');
    await expect
        .poll(
            async () =>
                (await refusal.isVisible())
                    ? 'refused'
                    : new URL(page.url()).pathname,
            { timeout: 15_000 },
        )
        .toMatch(/^(refused|\/admin)$/);
    if (await refusal.isVisible()) {
        throw new Error(
            `admin sign-in refused: ${(await page.locator('.fi-no-notification').first().innerText()).replace(/\s+/g, ' ')}`,
        );
    }
}

/**
 * Every spec reuses the session the admin-setup project signed in (tests/e2e/admin.setup.ts): its
 * cookies go into this page's context and the dashboard must open without the login page. One
 * sign-in per run instead of one per spec: parallel specs signing in at once went past Filament's
 * 5-a-minute limit per address (an MFA sign-in is two calls; P10a baseline run: "too many sign-in
 * attempts", read by the old helper as a refused code) and could replay each other's codes.
 */
export async function signInAdmin(page: Page): Promise<void> {
    const state = JSON.parse(readFileSync(ADMIN_STATE, 'utf8')) as {
        cookies: Parameters<BrowserContext['addCookies']>[0];
    };
    await page.context().addCookies(state.cookies);
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/admin$/);
}
