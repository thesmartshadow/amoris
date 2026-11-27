// Title cards for the demo videos: brand fonts (resources/fonts) and palette (tokens.css), the
// logo paths the store uses (resources/js/components/brand/logo-paths.ts). Arabic is shaped by
// Chrome, never by ffmpeg drawtext.
//   node scripts/demo-video/cards.mjs → storage/app/demo-video/cards/<video>/<NN>.png
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { ROOT, OUT } from './lib.mjs';

const paths = readFileSync(
    join(ROOT, 'resources/js/components/brand/logo-paths.ts'),
    'utf8',
);
const shape = (name) => {
    const m = paths.match(
        new RegExp(
            `export const ${name}: LogoShape = \\{\\s*viewBox: '([^']+)',\\s*d: '([^']+)'`,
        ),
    );
    if (!m) throw new Error(`logo shape ${name} not found`);
    return { viewBox: m[1], d: m[2] };
};
const monogram = shape('monogram');
const wordmark = shape('wordmark');
// fonts inlined (Chrome refuses @font-face from file:// pages: CORS on an opaque origin)
const font = (rel) =>
    `data:font/woff2;base64,${readFileSync(join(ROOT, 'resources/fonts', rel)).toString('base64')}`;

// the opening line is the client's disclaimer: OPENING_NOTE overrides the default wording
const OPENING_NOTE =
    process.env.OPENING_NOTE ?? 'المنتجات غير أموريس أمثلة للعرض فقط';

export const VIDEOS = {
    'store-desktop': {
        device: 'desktop',
        subtitle: 'المتجر على الحاسوب',
        chapters: [
            'الزيارة الأولى',
            'الصفحة الرئيسية',
            'العطور الرجالية: التصفية والترتيب',
            'البحث',
            'صفحة العطر والسلة',
            'إنشاء حساب والمفضلة',
            'إتمام الطلب',
            'طلباتي وحالة الطلب',
            'English',
        ],
    },
    'store-phone': {
        device: 'phone',
        subtitle: 'المتجر على الهاتف',
        chapters: [
            'الزيارة الأولى',
            'الصفحة الرئيسية',
            'العطور الرجالية: التصفية والترتيب',
            'البحث',
            'صفحة العطر والسلة',
            'إنشاء حساب والمفضلة',
            'إتمام الطلب',
            'طلباتي وحالة الطلب',
            'English',
        ],
    },
    admin: {
        device: 'desktop',
        subtitle: 'لوحة التحكم',
        chapters: [
            'لوحة المعلومات',
            'إضافة عطر بثلاثة أحجام وصور',
            'تعديل المخزون وسجلّه',
            'دورة حياة الطلب',
            'أقسام الصفحة الرئيسية',
            'الإعدادات وأثرها في المتجر',
            'صلاحيات الموظفين',
        ],
    },
};

const SIZES = {
    desktop: { width: 1440, height: 810, scale: 1920 / 1440 },
    phone: { width: 390, height: 844, scale: 1080 / 390 },
};

const css = (phone) => `
@font-face{font-family:'Alexandria';font-weight:100 900;src:url('${font('alexandria/alexandria-arabic-100-900.woff2')}') format('woff2');unicode-range:U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFC,U+200C-200E}
@font-face{font-family:'Alexandria';font-weight:100 900;src:url('${font('alexandria/alexandria-latin-100-900.woff2')}') format('woff2');unicode-range:U+0000-00FF,U+2000-206F}
@font-face{font-family:'Readex Pro';font-weight:160 700;src:url('${font('readex-pro/readex-pro-arabic-160-700.woff2')}') format('woff2');unicode-range:U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFC,U+200C-200E}
@font-face{font-family:'Readex Pro';font-weight:160 700;src:url('${font('readex-pro/readex-pro-latin-160-700.woff2')}') format('woff2');unicode-range:U+0000-00FF,U+2000-206F}
@font-face{font-family:'Josefin Sans';font-weight:100 700;src:url('${font('josefin-sans/josefin-sans-latin-100-700.woff2')}') format('woff2')}
:root{--navy-950:#0e1830;--navy-900:#162443;--foil-300:#e2c7a5;--foil-400:#d6b48f;--foil-500:#c8a588;--ivory-50:#f6f1ea}
html,body{margin:0;height:100%;background:var(--navy-950);color:var(--ivory-50)}
body{display:grid;place-items:center;font-family:'Readex Pro',sans-serif;
 background-image:repeating-linear-gradient(135deg,rgba(226,199,165,.035) 0 1px,transparent 1px 9px)}
.card{display:flex;flex-direction:column;align-items:center;text-align:center;gap:${phone ? 18 : 22}px;padding:0 24px}
.mono{height:${phone ? 46 : 54}px;fill:var(--foil-400)}
.word{height:${phone ? 30 : 40}px;fill:var(--foil-400)}
.num{font-family:'Josefin Sans',sans-serif;letter-spacing:.32em;font-size:${phone ? 13 : 14}px;color:var(--foil-300);direction:ltr;padding-inline-start:.32em}
.rule{width:${phone ? 96 : 140}px;height:1px;background:var(--foil-500)}
h1{margin:0;font-family:'Alexandria',sans-serif;font-weight:500;font-size:${phone ? 32 : 52}px;line-height:1.35;color:var(--ivory-50)}
h1.latin{font-family:'Alexandria',sans-serif;letter-spacing:.02em}
p{margin:0;font-size:${phone ? 16 : 20}px;line-height:1.7;color:var(--foil-300)}
.sub{font-size:${phone ? 18 : 24}px;color:var(--ivory-50);opacity:.85}
.frame{position:fixed;inset:${phone ? 14 : 22}px;border:1px solid rgba(200,165,136,.35);pointer-events:none}`;

const svg = (s, cls) =>
    `<svg class="${cls}" viewBox="${s.viewBox}" xmlns="http://www.w3.org/2000/svg"><path d="${s.d}"/></svg>`;

function opening(video) {
    return `<div class="frame"></div><div class="card">${svg(wordmark, 'word')}<div class="rule"></div>
<h1>معاينة متجر أموريس</h1><p class="sub">${video.subtitle}</p><p>${OPENING_NOTE}</p></div>`;
}

function chapter(title, index) {
    const latin = /^[A-Za-z ]+$/.test(title);
    return `<div class="frame"></div><div class="card">${svg(monogram, 'mono')}<div class="num">${String(index).padStart(2, '0')}</div><div class="rule"></div>
<h1${latin ? ' class="latin" dir="ltr"' : ''}>${title}</h1></div>`;
}

export async function renderCards(only) {
    const browser = await chromium.launch({
        executablePath: '/usr/bin/google-chrome',
        headless: true,
    });
    for (const [name, video] of Object.entries(VIDEOS)) {
        if (only && only !== name) continue;
        const phone = video.device === 'phone';
        const size = SIZES[video.device];
        const page = await browser.newPage({
            viewport: { width: size.width, height: size.height },
            deviceScaleFactor: size.scale,
        });
        const dir = join(OUT, 'cards', name);
        mkdirSync(dir, { recursive: true });
        const bodies = [
            opening(video),
            ...video.chapters.map((t, i) => chapter(t, i + 1)),
        ];
        for (const [i, body] of bodies.entries()) {
            // a file page, so the file:// fonts load (setContent's about:blank cannot read them)
            const html = join(dir, 'card.html');
            writeFileSync(
                html,
                `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>${css(phone)}</style></head><body>${body}</body></html>`,
            );
            await page.goto(pathToFileURL(html).href);
            await page.evaluate(() => document.fonts.ready);
            const loaded = await page.evaluate(() =>
                document.fonts.check('500 40px Alexandria', 'معاينة'),
            );
            if (!loaded)
                throw new Error('Alexandria did not load for the title card');
            await page.waitForTimeout(150);
            await page.screenshot({
                path: join(dir, `${String(i).padStart(2, '0')}.png`),
            });
        }
        await page.close();
    }
    await browser.close();
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
    await renderCards(process.argv[2]);
    console.log('cards rendered');
}
