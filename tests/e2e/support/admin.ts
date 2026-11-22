import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';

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

/**
 * Password, then the authenticator code. Filament refuses a code that was already used, so when
 * another spec signed in during the same 30 s step, wait for the next step and sign in again.
 * With MFA a sign-in is two `authenticate` calls, and Filament allows 5 a minute per address:
 * when the specs together reach that, the code field does not come — wait the minute out.
 */
export async function signInAdmin(page: Page): Promise<void> {
    const owner = demoOwner();

    for (let attempt = 0; attempt < 4; attempt++) {
        await page.goto('/admin/login');
        await page.locator('input[type="email"]').fill(owner.email);
        await page.locator('input[type="password"]').fill(owner.password);
        await page.locator('form button[type="submit"]').click();

        const first = page.locator('input[autocomplete="one-time-code"]');
        try {
            await first.waitFor({ timeout: 8_000 });
        } catch {
            // rate limited (Filament's notice): the limiter's minute passes, then again
            await page.waitForTimeout(61_000);
            continue;
        }
        await first.click();
        await page.keyboard.type(totp(owner.totp));
        // the challenge form has two submit buttons (confirm, use a recovery code): Enter confirms
        await page.keyboard.press('Enter');
        try {
            await page.waitForURL('**/admin', { timeout: 5_000 });
            return;
        } catch {
            // a used or expired code: the next 30 s step
            await page.waitForTimeout(30_000 - (Date.now() % 30_000) + 500);
        }
    }
    throw new Error('admin sign-in: refused 4 times (code or rate limit)');
}
