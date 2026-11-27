// Client demo videos (2026-11-27): shared recording harness.
//
// Chrome runs headed on a private Xvfb display (so the recording never touches the desktop),
// rendering on the real GPU through ANGLE/Vulkan (refuses SwiftShader/llvmpipe). Each chapter is
// captured separately by ffmpeg x11grab at 60 fps (lossless), then assemble.sh joins chapters and
// title cards. The pointer is a DOM overlay (desktop arrow / phone touch dot) driven by real
// Playwright mouse/touch input, so hover states and taps are genuine.
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, existsSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
export const OUT = join(ROOT, 'storage/app/demo-video');
export const BASE = process.env.BASE ?? 'http://localhost:8080';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const DEVICES = {
    desktop: {
        display: ':97',
        css: { w: 1440, h: 810 },
        px: { w: 1920, h: 1080 },
        scale: 1920 / 1440,
    },
    phone: {
        display: ':98',
        css: { w: 390, h: 844 },
        px: { w: 1080, h: 2338 },
        scale: 1080 / 390,
    },
};

const PHONE_UA =
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36';

function startXvfb(dev) {
    const lock = `/tmp/.X${dev.display.slice(1)}-lock`;
    if (existsSync(lock)) {
        try {
            execFileSync('pkill', ['-f', `Xvfb ${dev.display} `]);
        } catch {}
        rmSync(lock, { force: true });
    }
    const x = spawn(
        'Xvfb',
        [
            dev.display,
            '-screen',
            '0',
            `${dev.px.w}x${dev.px.h}x24`,
            '-nolisten',
            'tcp',
            '-dpi',
            '96',
        ],
        {
            stdio: 'ignore',
            detached: false,
        },
    );
    return x;
}

/** Fake pointer + touch dot, re-created on every full page load. */
const OVERLAY = (mode) => {
    const install = () => {
        if (document.getElementById('__demo_cursor') || !document.body) return;
        const style = document.createElement('style');
        style.textContent = `${mode === 'phone' ? '*' : 'html'}{scrollbar-width:none!important}
#__demo_cursor{position:fixed;inset-inline-start:auto;left:0;top:0;width:22px;height:22px;z-index:2147483647;pointer-events:none;will-change:transform;transition:opacity .2s}
#__demo_cursor svg{display:block;filter:drop-shadow(0 1px 2px rgba(0,0,0,.35))}
#__demo_ring{position:fixed;left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:2px solid rgba(201,162,107,.95);z-index:2147483646;pointer-events:none;opacity:0;transform:scale(.4)}
#__demo_ring.on{animation:__demo_ring .45s ease-out}
@keyframes __demo_ring{0%{opacity:.9;transform:scale(.4)}100%{opacity:0;transform:scale(1.3)}}
#__demo_touch{position:fixed;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:rgba(255,255,255,.55);box-shadow:0 0 0 2px rgba(20,28,56,.35),0 2px 10px rgba(0,0,0,.25);z-index:2147483647;pointer-events:none;opacity:0;transition:opacity .18s, transform .18s;transform:scale(.7)}
#__demo_touch.on{opacity:1;transform:scale(1)}`;
        document.head.appendChild(style);
        const saved = JSON.parse(
            sessionStorage.getItem('__demo_xy') || 'null',
        ) || [window.innerWidth * 0.5, window.innerHeight * 0.6];
        if (mode === 'desktop') {
            const c = document.createElement('div');
            c.id = '__demo_cursor';
            c.innerHTML =
                '<svg width="22" height="22" viewBox="0 0 22 22"><path d="M3 2 L3 18 L7.2 14.2 L10 20.5 L12.8 19.3 L10.1 13.2 L16 13.2 Z" fill="#fff" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/></svg>';
            const ring = document.createElement('div');
            ring.id = '__demo_ring';
            document.body.append(ring, c);
            const put = (x, y) => {
                c.style.transform = `translate(${x - 3}px, ${y - 2}px)`;
                sessionStorage.setItem('__demo_xy', JSON.stringify([x, y]));
            };
            put(saved[0], saved[1]);
            addEventListener('mousemove', (e) => put(e.clientX, e.clientY), {
                capture: true,
                passive: true,
            });
            addEventListener(
                'mousedown',
                (e) => {
                    ring.style.left = e.clientX + 'px';
                    ring.style.top = e.clientY + 'px';
                    ring.classList.remove('on');
                    void ring.offsetWidth;
                    ring.classList.add('on');
                },
                { capture: true, passive: true },
            );
        } else {
            const t = document.createElement('div');
            t.id = '__demo_touch';
            document.body.append(t);
            const put = (e) => {
                const p = e.touches[0] || e.changedTouches[0];
                if (!p) return;
                t.style.left = p.clientX + 'px';
                t.style.top = p.clientY + 'px';
            };
            addEventListener(
                'touchstart',
                (e) => {
                    put(e);
                    t.classList.add('on');
                },
                { capture: true, passive: true },
            );
            addEventListener('touchmove', put, {
                capture: true,
                passive: true,
            });
            addEventListener(
                'touchend',
                () => setTimeout(() => t.classList.remove('on'), 120),
                { capture: true, passive: true },
            );
            addEventListener('touchcancel', () => t.classList.remove('on'), {
                capture: true,
                passive: true,
            });
        }
    };
    if (document.readyState === 'loading')
        document.addEventListener('DOMContentLoaded', install);
    else install();
    new MutationObserver(install).observe(document.documentElement, {
        childList: true,
        subtree: false,
    });
};

export async function launch(kind, { profile } = {}) {
    const dev = DEVICES[kind];
    const xvfb = startXvfb(dev);
    await sleep(600);
    const dir = profile ?? join(OUT, 'profiles', `${kind}-${Date.now()}`);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(join(dir, 'Default'), { recursive: true });
    // no translate bubble on Arabic pages, no save-password / autofill prompts after register
    writeFileSync(
        join(dir, 'Default', 'Preferences'),
        JSON.stringify({
            translate: { enabled: false },
            translate_blocked_languages: ['ar', 'en'],
            intl: { accept_languages: 'ar,en' },
            credentials_enable_service: false,
            profile: { password_manager_enabled: false },
            autofill: { profile_enabled: false, credit_card_enabled: false },
        }),
    );
    const phone = kind === 'phone';
    const context = await chromium.launchPersistentContext(dir, {
        executablePath: '/usr/bin/google-chrome',
        headless: false,
        viewport: null,
        ...(phone ? { userAgent: PHONE_UA } : {}),
        bypassCSP: true,
        locale: 'ar-IQ',
        timezoneId: 'Asia/Baghdad',
        ignoreDefaultArgs: ['--enable-automation'],
        args: [
            '--use-angle=vulkan',
            '--enable-features=Vulkan',
            '--ignore-gpu-blocklist',
            '--kiosk',
            `--window-size=${dev.css.w},${dev.css.h}`,
            '--window-position=0,0',
            `--force-device-scale-factor=${dev.scale}`,
            '--disable-features=Translate,TranslateUI,PasswordManagerOnboarding,AutofillServerCommunication',
            '--disable-translate',
            '--no-first-run',
            '--no-default-browser-check',
            '--disable-infobars',
            '--disable-session-crashed-bubble',
            '--disable-backgrounding-occluded-windows',
            '--disable-renderer-backgrounding',
            '--password-store=basic',
            '--lang=ar',
        ],
        env: { ...process.env, DISPLAY: dev.display, WAYLAND_DISPLAY: '' },
    });
    await context.addInitScript(OVERLAY, kind);
    const page = context.pages()[0] ?? (await context.newPage());
    if (phone) {
        // phone emulation over CDP on the kiosk window itself (Playwright's viewport emulation
        // brings back the tab strip): mobile viewport, touch, coarse pointer, mobile UA hints
        const cdp = await context.newCDPSession(page);
        await cdp.send('Emulation.setDeviceMetricsOverride', {
            width: dev.css.w,
            height: dev.css.h,
            deviceScaleFactor: dev.scale,
            mobile: true,
        });
        await cdp.send('Emulation.setTouchEmulationEnabled', {
            enabled: true,
            maxTouchPoints: 5,
        });
        await cdp.send('Emulation.setEmitTouchEventsForMouse', {
            enabled: true,
            configuration: 'mobile',
        });
        await cdp.send('Network.setUserAgentOverride', {
            userAgent: PHONE_UA,
            platform: 'Linux armv8l',
            userAgentMetadata: {
                platform: 'Android',
                platformVersion: '14',
                architecture: '',
                model: 'Pixel 8',
                mobile: true,
                brands: [{ brand: 'Google Chrome', version: '158' }],
            },
        });
        page.__cdp = cdp;
    }
    const renderer = await page.evaluate(() => {
        const gl = document.createElement('canvas').getContext('webgl2');
        const ext = gl?.getExtension('WEBGL_debug_renderer_info');
        return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'no webgl2';
    });
    if (/swiftshader|llvmpipe|no webgl/i.test(renderer)) {
        await context.close();
        xvfb.kill();
        throw new Error(`not a hardware renderer: ${renderer}`);
    }
    console.log(`[${kind}] renderer: ${renderer}`);
    const rec = new Recorder(dev);
    const io = new Io(page, kind);
    return {
        context,
        page,
        dev,
        rec,
        io,
        async close() {
            await rec.stop();
            await context.close();
            xvfb.kill();
        },
    };
}

/** One ffmpeg x11grab process per chapter: lossless, so the final encode is the only lossy step. */
export class Recorder {
    constructor(dev) {
        this.dev = dev;
        this.proc = null;
    }
    async start(file) {
        mkdirSync(dirname(file), { recursive: true });
        const { w, h } = this.dev.px;
        this.file = file;
        this.proc = spawn(
            'ffmpeg',
            [
                '-hide_banner',
                '-loglevel',
                'error',
                '-y',
                '-f',
                'x11grab',
                '-draw_mouse',
                '0',
                '-framerate',
                '60',
                '-video_size',
                `${w}x${h}`,
                '-thread_queue_size',
                '512',
                '-i',
                `${this.dev.display}.0+0,0`,
                '-c:v',
                'libx264rgb',
                '-preset',
                'ultrafast',
                '-qp',
                '0',
                '-threads',
                '6',
                file,
            ],
            { stdio: ['pipe', 'inherit', 'inherit'] },
        );
        this.done = new Promise((r) => this.proc.on('exit', r));
        await sleep(400); // ffmpeg is grabbing before the first move
    }
    async stop() {
        if (!this.proc) return;
        await sleep(300);
        this.proc.stdin.write('q');
        await this.done;
        this.proc = null;
    }
}

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Human-paced input: eased pointer moves, wheel scrolls Lenis can smooth, touch gestures. */
export class Io {
    constructor(page, kind) {
        this.page = page;
        this.kind = kind;
        this.x = kind === 'phone' ? 195 : 720;
        this.y = kind === 'phone' ? 600 : 480;
        this.cdp = null;
        this.tempo = kind === 'phone' ? 0.65 : 1; // the phone video is the shorter cut
    }
    async session() {
        if (!this.cdp)
            this.cdp =
                this.page.__cdp ??
                (await this.page.context().newCDPSession(this.page));
        return this.cdp;
    }
    pause(ms = 1200) {
        return sleep(ms * this.tempo);
    }
    async moveTo(x, y, duration) {
        const dx = x - this.x;
        const dy = y - this.y;
        const dist = Math.hypot(dx, dy);
        const dur = duration ?? Math.min(950, Math.max(280, dist * 0.75));
        const t0 = Date.now();
        const sx = this.x;
        const sy = this.y;
        for (;;) {
            const t = Math.min(1, (Date.now() - t0) / dur);
            const k = ease(t);
            // a slight arc, as a hand moves
            const arc = Math.sin(Math.PI * t) * Math.min(40, dist * 0.06);
            const px = sx + dx * k + (dy / (dist || 1)) * arc;
            const py = sy + dy * k - (dx / (dist || 1)) * arc;
            await this.page.mouse.move(px, py);
            if (t >= 1) break;
            await sleep(14);
        }
        this.x = x;
        this.y = y;
    }
    /** Visible point of a locator (center, nudged), after bringing it into view. */
    async pointOf(locator, { ox = 0, oy = 0, reveal = true } = {}) {
        await locator.waitFor({ state: 'visible', timeout: 20_000 });
        // a click only scrolls when its target is (partly) off screen
        if (reveal) await this.reveal(locator, { margin: 0.03 });
        const box = await locator.boundingBox();
        if (!box) throw new Error('no box for locator');
        return [box.x + box.width / 2 + ox, box.y + box.height / 2 + oy];
    }
    async hover(locator, opts) {
        const [x, y] = await this.pointOf(locator, opts);
        if (this.kind === 'phone') return;
        await this.moveTo(x, y);
    }
    async click(locator, opts = {}) {
        const [x, y] = await this.pointOf(locator, opts);
        if (this.kind === 'phone') {
            await sleep(250);
            await this.tap(x, y);
        } else {
            await this.moveTo(x, y);
            await sleep(opts.hold ?? 220);
            await this.page.mouse.down();
            await sleep(70);
            await this.page.mouse.up();
        }
        await sleep(opts.after ?? 450);
    }
    async tap(x, y) {
        const s = await this.session();
        const pt = [{ x, y, radiusX: 8, radiusY: 8, force: 1 }];
        await s.send('Input.dispatchTouchEvent', {
            type: 'touchStart',
            touchPoints: pt,
        });
        await sleep(110);
        await s.send('Input.dispatchTouchEvent', {
            type: 'touchEnd',
            touchPoints: [],
        });
        this.x = x;
        this.y = y;
    }
    async type(locator, text, { delay = 85 } = {}) {
        await this.click(locator, { after: 200 });
        // a field with a default ("0") is replaced, as a person selects it before typing
        const current = await locator.inputValue().catch(() => '');
        if (current !== '') {
            await this.page.keyboard.press('Control+A');
            await sleep(120);
        }
        const d = delay * this.tempo;
        for (const ch of text) {
            await this.page.keyboard.insertText(ch);
            await sleep(d + Math.random() * d * 0.6);
        }
        await sleep(300);
    }
    async select(locator, label) {
        // a native <select> popup is a separate OS window (not drawn in kiosk capture): point at
        // the control, then choose through the page, as the eye would see the value change
        const [x, y] = await this.pointOf(locator);
        if (this.kind === 'phone') {
            // a tap would open Chrome's desktop-style list (Android shows its own sheet): show the
            // touch on the field instead, then set the value
            await this.page.evaluate(
                ([px, py]) => {
                    const t = document.getElementById('__demo_touch');
                    if (!t) return;
                    t.style.left = px + 'px';
                    t.style.top = py + 'px';
                    t.classList.add('on');
                    setTimeout(() => t.classList.remove('on'), 260);
                },
                [x, y],
            );
        } else {
            await this.moveTo(x, y);
            await sleep(250);
        }
        await sleep(350);
        await locator.selectOption({ label });
        await sleep(600);
    }
    /** A finger drag from (x0,y0) by (dx,dy) over `ms`; `hold` ms still at the end stops any fling. */
    async drag(x0, y0, dx, dy, ms = 380, hold = 90) {
        const s = await this.session();
        const pt = (x, y) => [{ x, y, radiusX: 9, radiusY: 9, force: 1 }];
        await s.send('Input.dispatchTouchEvent', {
            type: 'touchStart',
            touchPoints: pt(x0, y0),
        });
        const t0 = Date.now();
        for (;;) {
            const t = Math.min(1, (Date.now() - t0) / ms);
            const k = ease(t);
            await s.send('Input.dispatchTouchEvent', {
                type: 'touchMove',
                touchPoints: pt(x0 + dx * k, y0 + dy * k),
            });
            if (t >= 1) break;
            await sleep(14);
        }
        await sleep(hold);
        await s.send('Input.dispatchTouchEvent', {
            type: 'touchEnd',
            touchPoints: [],
        });
    }
    /** Scroll by `dy` CSS px over roughly `ms`, as wheel ticks (desktop) or finger drags (phone). */
    async scrollBy(dy, ms = 1400) {
        if (this.kind === 'phone') {
            const steps = Math.max(1, Math.ceil(Math.abs(dy) / 430));
            const part = dy / steps;
            for (let i = 0; i < steps; i++) {
                const y0 = part > 0 ? 690 : 240;
                await this.drag(
                    150 + Math.random() * 60,
                    y0,
                    -4 + Math.random() * 8,
                    -part,
                    Math.max(300, ms / steps - 220),
                );
                await sleep(200);
            }
            await sleep(300);
            return;
        }
        const ticks = Math.max(1, Math.round(Math.abs(dy) / 90));
        const per = dy / ticks;
        const gap = ms / ticks;
        for (let i = 0; i < ticks; i++) {
            await this.page.mouse.wheel(0, per);
            await sleep(gap);
        }
        await sleep(450);
    }
    async scrollTop() {
        const y = await this.page.evaluate(() => window.scrollY);
        if (y > 0) await this.scrollBy(-y, Math.min(2500, 500 + y * 0.5));
    }
    /**
     * Smoothly bring a locator into the band [margin, 1 − margin] of the viewport. Stops as soon as a
     * scroll does not move the page (fixed headers, overlays, nested scrollers): never loops.
     */
    async reveal(locator, { margin = 0.18 } = {}) {
        for (let i = 0; i < 8; i++) {
            const box = await locator.boundingBox();
            const { vh, y0 } = await this.page.evaluate(() => ({
                vh: window.innerHeight,
                y0: window.scrollY,
            }));
            if (!box) return;
            const top = vh * margin;
            const bottom = vh * (1 - margin);
            if (box.y >= top && box.y + box.height <= bottom) return;
            if (box.height > bottom - top && box.y >= 0 && box.y < vh * 0.5)
                return;
            const target = box.y + box.height / 2 - vh / 2;
            const step =
                Math.sign(target) * Math.min(Math.abs(target), vh * 0.8);
            if (Math.abs(step) < 8) return;
            await this.scrollBy(
                step,
                Math.min(1600, 400 + Math.abs(step) * 0.9),
            );
            const y1 = await this.page.evaluate(() => window.scrollY);
            if (Math.abs(y1 - y0) < 2) return; // the page cannot bring it closer
        }
    }
    /** Horizontal swipe on an element (phone gallery). */
    async swipe(locator, dx) {
        const [x, y] = await this.pointOf(locator);
        await this.drag(x + dx / 2, y, -dx, 0, 320, 0);
        await sleep(700);
    }
}

/** Store hydration signal (tests/e2e/support/interactive.ts). */
export async function interactive(page) {
    await page
        .locator('html[data-motion]')
        .waitFor({ state: 'attached', timeout: 20_000 });
}

/**
 * Off-camera admin sign-in (before any chapter records): the demo owner's password and TOTP come
 * from storage/playwright/admin-demo.json (AdminDemoSeeder) and are never printed. "Remember this
 * device" is ticked, so the panel never shows the challenge again in this profile.
 */
export async function signInAdmin(page) {
    const { createHmac } = await import('node:crypto');
    const { readFileSync } = await import('node:fs');
    const owner = JSON.parse(
        readFileSync(join(ROOT, 'storage/playwright/admin-demo.json'), 'utf8'),
    );
    const b32 = (secret) => {
        const a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
        let bits = '';
        for (const c of secret.replace(/=+$/, '').toUpperCase())
            bits += a.indexOf(c).toString(2).padStart(5, '0');
        const out = [];
        for (let i = 0; i + 8 <= bits.length; i += 8)
            out.push(parseInt(bits.slice(i, i + 8), 2));
        return Buffer.from(out);
    };
    const totp = (secret, at) => {
        const counter = Buffer.alloc(8);
        counter.writeBigUInt64BE(BigInt(Math.floor(at / 30000)));
        const h = createHmac('sha1', b32(secret)).update(counter).digest();
        const o = h[h.length - 1] & 0xf;
        return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(
            6,
            '0',
        );
    };
    await page.goto(`${BASE}/admin/login`);
    await page.locator('input[type="email"]').fill(owner.email);
    await page.locator('input[type="password"]').fill(owner.password);
    await page.locator('form button[type="submit"]').click();
    const code = page.locator('input[autocomplete="one-time-code"]');
    await code.waitFor({ timeout: 20_000 });
    // a fresh 30 s step, so a code is never reused across runs
    const left = 30000 - (Date.now() % 30000);
    if (left < 6000) await sleep(left + 500);
    const remember = page.getByRole('checkbox', { name: /تذكّر|تذكر|Remember/ });
    if (await remember.count()) await remember.first().check();
    await code.fill(totp(owner.totp, Date.now()));
    await page.keyboard.press('Enter');
    await page.waitForURL(
        (u) => u.pathname === '/admin' || u.pathname === '/admin/',
        { timeout: 20_000 },
    );
}
