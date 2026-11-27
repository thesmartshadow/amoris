// Client demo video (c) the admin panel, Arabic, desktop 1440.
//   node scripts/demo-video/admin.mjs [--dry]
// → storage/app/demo-video/raw/admin/NN-<chapter>.mkv
// The sign-in happens off camera (signInAdmin) before the first chapter records: no password,
// authenticator code or e-mail is ever on screen.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch, BASE, OUT, sleep, interactive, signInAdmin } from './lib.mjs';

const dry = process.argv.includes('--dry');
const s = await launch('desktop');
const { page: p, io, rec } = s;
io.tempo = 0.75; // the panel video: brisker pauses and typing
const raw = `${OUT}/raw/admin`;
mkdirSync(raw, { recursive: true });
let n = 0;

async function chapter(name, fn) {
    n++;
    const file = `${raw}/${String(n).padStart(2, '0')}-${name}.mkv`;
    console.log(`▶ ${n} ${name}`);
    if (!dry) await rec.start(file);
    try {
        await fn();
    } catch (e) {
        writeFileSync(
            `${raw}/ERROR-${name}.txt`,
            `${p.url()}\n${e.stack}\n\n${await p
                .locator('body')
                .ariaSnapshot()
                .catch(() => '')}`,
        );
        await p
            .screenshot({ path: `${raw}/ERROR-${name}.png` })
            .catch(() => {});
        if (!dry) await rec.stop();
        throw e;
    }
    if (!dry) await rec.stop();
    else
        await p.screenshot({
            path: `${raw}/dry-${String(n).padStart(2, '0')}-${name}.png`,
        });
}

const role = (r, name, opts = {}) => p.getByRole(r, { name, ...opts });
// a sidebar link's name may carry its count badge («الطلبات 2»)
const nav = (name) =>
    p.locator('.fi-sidebar').getByRole('link', {
        name: new RegExp(
            `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s+\\d+)?$`,
        ),
    });
const settled = async () => {
    await p.waitForLoadState('networkidle').catch(() => {});
    await sleep(300);
};
const saved = async () => {
    await p.locator('.fi-no-notification').first().waitFor({ timeout: 15_000 });
};
const modal = () => p.locator('.fi-modal-window:visible').last();
/** Through the sidebar when the link is there (it looks like a person using the panel), else by URL. */
const go = async (label, path) => {
    const link = nav(label);
    if (await link.count()) {
        // the sidebar scrolls on its own: bring the link into it first (the page does not move)
        await link.evaluate((el) =>
            el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }),
        );
        await sleep(600);
        await io.click(link, { reveal: false });
        await p.waitForURL((u) => u.pathname === path, { waitUntil: 'commit' });
    } else {
        await p.goto(`${BASE}${path}`);
    }
    await settled();
};
const photos = [
    'night-amber-1.jpg',
    'night-amber-2.jpg',
    'night-amber-3.jpg',
].map((f) => join(OUT, 'photos', f));

await signInAdmin(p);
await p.goto(`${BASE}/admin`);
await settled();
await sleep(1500);

try {
    await chapter('dashboard', async () => {
        await io.pause(1800);
        await io.hover(p.getByText('طلبات جديدة').first());
        await io.pause(1400);
        await io.hover(p.getByText('مبيعات اليوم').first());
        await io.pause(1400);
        await io.hover(p.getByText('المبالغ المستلمة هذا الشهر').first());
        await io.pause(1200);
        await io.reveal(p.getByRole('heading', { name: 'آخر الطلبات' }), {
            margin: 0.12,
        });
        await io.pause(2600);
        await io.pause(500);
    });

    await chapter('add-perfume', async () => {
        await go('المنتجات', '/admin/products');
        await p.waitForURL('**/admin/products');
        await settled();
        await io.pause(1200);
        await io.click(
            p
                .getByRole('main')
                .getByRole('link')
                .filter({ hasText: /إضافة|جديد/ })
                .filter({ visible: true })
                .first(),
        );
        await p.waitForURL('**/admin/products/create');
        await settled();
        await io.pause(800);

        await io.type(role('textbox', 'الاسم*').first(), 'عنبر الليل');
        // the English name sits on the second language tab of the same field
        await io.click(p.getByRole('tab', { name: 'الإنجليزية' }).first());
        await io.type(
            role('textbox', 'الاسم*').filter({ visible: true }).first(),
            'Night Amber',
            { delay: 70 },
        );
        await io.click(p.getByRole('tab', { name: 'العربية' }).first());
        await io.type(role('textbox', 'الرابط (بالإنجليزية)*'), 'night-amber', {
            delay: 70,
        });

        await io.click(role('button', 'الماركة*'));
        await io.pause(400);
        for (const ch of 'نور') {
            await p.keyboard.insertText(ch);
            await sleep(160);
        }
        await io.pause(1100);
        await io.click(role('option', 'نور للعطور'));
        await io.select(role('combobox', 'الجنس*'), 'رجالي');
        await io.select(role('combobox', 'التركيز*'), 'أو دو بارفان');
        await io.type(
            p
                .getByRole('textbox', { name: 'الوصف' })
                .filter({ visible: true })
                .first(),
            'عنبر دافئ مع الهيل، لأمسيات الشتاء.',
            { delay: 60 },
        );
        await io.pause(600);

        // notes: type a note, Enter
        await io.click(p.getByRole('tab', { name: 'الرائحة' }).first());
        await io.pause(700);
        const notes = async (label, words) => {
            const box = role('combobox', label);
            await io.click(box, { after: 150 });
            for (const w of words) {
                for (const ch of w) {
                    await p.keyboard.insertText(ch);
                    await sleep(90);
                }
                await p.keyboard.press('Enter');
                await sleep(350);
            }
        };
        await notes('النوتات العليا', ['برغموت', 'هيل']);
        await notes('نوتات القلب', ['عنبر']);
        await notes('النوتات الأساسية', ['عود', 'مسك']);
        await io.pause(700);

        // three photos, dropped on the uploader (the file dialog itself is an OS window)
        await io.click(p.getByRole('tab', { name: 'الصور' }).first());
        await io.pause(600);
        const zone = p.getByRole('group', { name: 'صور المنتج' });
        await io.hover(zone);
        await io.pause(500);
        await zone.locator('input[type=file]').setInputFiles(photos);
        await p
            .locator(
                '.filepond--item[data-filepond-item-state="processing-complete"], .filepond--file-status-main:has-text("اكتمل")',
            )
            .nth(2)
            .waitFor({ timeout: 30_000 })
            .catch(() => {});
        await io.pause(2400);

        await io.click(p.getByRole('tab', { name: 'العرض والتمييز' }).first());
        await io.pause(600);
        for (const name of ['ظاهر في المتجر', 'جديد']) {
            const sw = role('switch', name);
            if ((await sw.getAttribute('aria-checked')) !== 'true')
                await io.click(sw);
        }
        await io.pause(800);
        await io.click(role('button', 'إضافة', { exact: true }));
        await p.waitForURL(/\/admin\/products\/\d+(\/edit)?$/, {
            timeout: 30_000,
        });
        await settled();
        await io.pause(1200);

        // three sizes with price and opening stock
        const sizes = [
            { ml: '30', price: '25000', stock: '12' },
            { ml: '50', price: '35000', stock: '20' },
            { ml: '100', price: '55000', stock: '8' },
        ];
        const sizesPanel = p.getByRole('tabpanel', { name: 'الأحجام والأسعار' });
        await io.reveal(sizesPanel, { margin: 0.1 });
        for (const size of sizes) {
            await io.click(role('button', 'إضافة حجم'));
            const m = modal();
            await m.waitFor();
            await io.pause(500);
            await io.type(
                m
                    .getByRole('spinbutton', { name: /الحجم/ })
                    .or(m.getByRole('textbox', { name: /الحجم/ }))
                    .first(),
                size.ml,
            );
            const sku = m.getByRole('textbox', { name: /SKU/ });
            if ((await sku.count()) && (await sku.inputValue()) === '')
                await io.type(sku, `NIGHTAMBER-${size.ml}`, { delay: 45 });
            await io.type(
                m
                    .getByRole('spinbutton', { name: /^السعر \(/ })
                    .or(m.getByRole('textbox', { name: /^السعر \(/ }))
                    .first(),
                size.price,
            );
            const opening = m.getByRole('spinbutton', {
                name: /المخزون|الكمية/,
            });
            if (await opening.count())
                await io.type(opening.first(), size.stock);
            await io.click(
                m.getByRole('button', { name: /^(إضافة|حفظ|إنشاء)$/ }).first(),
            );
            await saved();
            await io.pause(1000);
        }
        await io.pause(1500);
    });

    await chapter('stock', async () => {
        const row = p.locator('.fi-ta-row').filter({
            has: p.locator('.fi-ta-cell-size-ml', {
                hasText: /^\s*50 مل\s*$/,
            }),
        });
        await io.click(row.getByRole('button', { name: 'تعديل المخزون' }));
        const m = modal();
        await m.waitFor();
        await io.pause(900);
        const reason = m.getByRole('combobox').first();
        const reasonOptions = await reason
            .locator('option')
            .allTextContents()
            .catch(() => []);
        const restock = reasonOptions.find((o) => /استلام/.test(o));
        if (restock) await io.select(reason, restock.trim());
        await io.type(m.getByRole('spinbutton').first(), '6');
        const note = m.getByRole('textbox').filter({ visible: true }).last();
        if (await note.count())
            await io.type(note, 'شحنة جديدة من المورّد', { delay: 70 });
        await io.pause(600);
        await io.click(
            m
                .getByRole('button', {
                    name: /^(حفظ|تأكيد|تعديل المخزون|تطبيق)$/,
                })
                .first(),
        );
        await saved();
        await io.pause(1500);
        await io.click(p.getByRole('tab', { name: 'سجل المخزون' }));
        await io.pause(1200);
        await io.reveal(p.getByRole('heading', { name: 'سجل المخزون' }), {
            margin: 0.12,
        });
        await io.pause(3200);
    });

    await chapter('order-lifecycle', async () => {
        await go('الطلبات', '/admin/orders');
        await p.waitForURL('**/admin/orders');
        await settled();
        await io.pause(1600);
        await io.click(
            p
                .locator('.fi-ta-row')
                .filter({ hasText: 'AM-2026-000008' })
                .locator('a')
                .first(),
        );
        await p.waitForURL(/\/admin\/orders\/\d+$/);
        await settled();
        await io.pause(1800);
        const step = async (name) => {
            await io.click(
                p
                    .getByRole('main')
                    .getByRole('button', { name, exact: true })
                    .filter({ visible: true })
                    .first(),
            );
            const m = modal();
            // the confirmation modal animates in: give it a moment before deciding there is none
            await m.waitFor({ timeout: 3000 }).catch(() => {});
            if (await m.isVisible().catch(() => false)) {
                await io.pause(700);
                // the modal's submit, never its «إلغاء»
                await io.click(
                    m
                        .locator('.fi-modal-footer-actions')
                        .getByRole('button')
                        .filter({ hasNotText: /^\s*(إلغاء|إغلاق)\s*$/ })
                        .first(),
                );
            }
            await saved();
            await settled();
            await io.pause(1600);
        };
        await step('تأكيد الطلب');
        const next = async (re) => {
            const label = (
                await p
                    .getByRole('main')
                    .getByRole('button')
                    .filter({ hasText: re })
                    .filter({ visible: true })
                    .first()
                    .innerText()
            ).trim();
            console.log('  next action:', label);
            await step(label);
        };
        await next(/تجهيز/);
        await next(/إكمال|اكتمل|تسليم/);
        await step('تسجيل استلام المبلغ');
        await io.reveal(p.getByRole('heading', { name: 'سجل الطلب' }), {
            margin: 0.15,
        });
        await io.pause(3000);
    });

    await chapter('home-sections', async () => {
        await go('أقسام الرئيسية', '/admin/home-sections');
        await p.waitForURL('**/admin/home-sections');
        await settled();
        await io.pause(1500);
        await io.click(role('button', 'إعادة ترتيب السجلات'));
        await io.pause(900);
        const rows = p.locator('.fi-ta-row');
        const from = rows
            .filter({ hasText: 'وصل حديثاً' })
            .locator('[x-sortable-handle], .fi-ta-reorder-handle, button')
            .first();
        const to = rows.filter({ hasText: 'الأكثر مبيعاً' }).first();
        const [fx, fy] = await io.pointOf(from);
        const box = await to.boundingBox();
        await io.moveTo(fx, fy);
        await sleep(250);
        await p.mouse.down();
        await io.moveTo(fx, box.y + 6, 1100);
        await sleep(250);
        await p.mouse.up();
        await io.pause(1200);
        await io.click(role('button', /إنهاء إعادة ترتيب|إنهاء/).first());
        await settled();
        await io.pause(1200);
        // hide a section from the home page: its "visible" switch on the section's form
        await io.click(
            rows
                .filter({ hasText: 'العروض والتخفيضات' })
                .getByRole('link')
                .nth(2),
        );
        await p.waitForURL(/\/admin\/home-sections\/\d+\/edit/);
        await settled();
        await io.pause(1200);
        await io.click(p.getByRole('switch', { name: /^ظاهر/ }).first());
        await io.pause(700);
        await io.click(role('button', 'حفظ التغييرات'));
        await saved();
        await io.pause(900);
        await go('أقسام الرئيسية', '/admin/home-sections');
        await io.pause(2400);
    });

    await chapter('settings', async () => {
        await go('المخزون والسلة', '/admin/settings/commerce');
        await io.pause(1400);
        await io.click(p.getByRole('radio', { name: /^عند التأكيد / }));
        await io.pause(900);
        await io.click(role('button', 'حفظ التغييرات'));
        await saved();
        await io.pause(1200);

        await go('المحافظات وأجور التوصيل', '/admin/governorates');
        await io.pause(2600);

        await go('اللغة والأرقام', '/admin/settings/display');
        await io.pause(1000);
        await io.click(p.getByRole('radio', { name: 'أرقام عربية (١٢٣)' }));
        await io.pause(700);
        await io.click(role('button', 'حفظ التغييرات'));
        await saved();
        await io.pause(1000);

        await go('الحركة والمشهد ثلاثي الأبعاد', '/admin/settings/experience');
        await io.pause(1000);
        await io.click(role('switch', 'تفعيل المشهد ثلاثي الأبعاد في الرئيسية'));
        await io.pause(500);
        await io.click(role('switch', 'تفعيل مقدمة الشعار'));
        await io.pause(700);
        await io.click(role('button', 'حفظ التغييرات'));
        await saved();
        await io.pause(1200);

        // the storefront follows: Arabic digits in prices, the still hero instead of the 3D scene
        await p.goto(`${BASE}/ar`);
        await interactive(p);
        await io.pause(2800);
        await io.reveal(
            p
                .getByRole('region', { name: 'الأكثر مبيعاً', exact: true })
                .getByRole('heading')
                .first(),
            { margin: 0.15 },
        );
        await io.pause(1500);
        await io.hover(p.getByText(/د\.ع/).first());
        await io.pause(2400);
    });

    await chapter('staff', async () => {
        await go('الموظفون', '/admin/admins');
        await io.pause(1600);
        await io.click(
            p
                .locator('.fi-ta-row')
                .filter({ hasText: 'سارة' })
                .locator('a')
                .first(),
        );
        await p.waitForURL(/\/admin\/admins\/\d+\/edit/);
        await settled();
        await io.pause(1200);
        const extra = p.getByRole('heading', {
            name: 'صلاحيات إضافية لهذا الحساب',
        });
        await io.reveal(extra, { margin: 0.12 });
        await io.pause(900);
        await io.click(
            p.getByRole('checkbox', { name: 'تسجيل استلام المبلغ (مدفوع)' }),
        );
        await io.pause(600);
        await io.click(role('button', 'حفظ التغييرات'));
        await saved();
        await io.pause(1400);
        await go('صلاحيات الموظفين', '/admin/staff-permissions');
        await io.pause(1200);
        await io.reveal(
            p.getByRole('heading', { name: 'ما يستطيع كل موظف فعله' }),
            { margin: 0.12 },
        );
        await io.pause(3200);
    });
} finally {
    await s.close();
}
console.log('done admin', dry ? '(dry)' : '');
