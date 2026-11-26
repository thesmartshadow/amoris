// P10a-QA: storage/playwright/qa/records.jsonl (one line per case × device × language, written by
// tests/qa/support/qa.ts) → docs/QA-RUN-1.md. The UAT cases come from scripts/qa/cases.json (the
// sheet's «الحالات», exported once); the hand-written parts (defects, hand checks, notes) from
// scripts/qa/findings.md. One screenshot per UAT case (the Android-Arabic one, else the first)
// and every failure's screenshot are copied to docs/qa/run-1/ (the full set stays local, under
// storage/playwright/qa/shots, gitignored).
import {
    copyFileSync,
    existsSync,
    mkdirSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from 'node:fs';

const records = existsSync('storage/playwright/qa/records.jsonl')
    ? readFileSync('storage/playwright/qa/records.jsonl', 'utf8')
          .trim()
          .split('\n')
          .filter(Boolean)
          .map((l) => JSON.parse(l))
    : [];
const cases = JSON.parse(readFileSync('scripts/qa/cases.json', 'utf8'));
const findings = existsSync('scripts/qa/findings.md')
    ? readFileSync('scripts/qa/findings.md', 'utf8')
    : '';

const combos = [
    ['android', 'ar'],
    ['android', 'en'],
    ['iphone', 'ar'],
    ['iphone', 'en'],
    ['chrome', 'ar'],
    ['chrome', 'en'],
    ['safari', 'ar'],
    ['safari', 'en'],
    ['firefox', 'ar'],
    ['firefox', 'en'],
];
const head =
    '| ID | Case | And AR | And EN | iPh AR | iPh EN | Chr AR | Chr EN | Saf AR | Saf EN | FF AR | FF EN | Evidence |';
const rule = '|---|---|' + combos.map(() => ':-:|').join('') + '---|';

// hand checks: cases automation cannot judge (a person on a real device / network / inbox)
const hand = {
    'PF-01': 'real 4G timing',
    'PF-02': 'real 4G timing',
    'PF-03': 'touch feel on a real phone',
    'PF-04': '3D telemetry on the real phone',
    'EM-01': 'inbox vs spam (Gmail/Outlook)',
    'EM-02': 'inbox vs spam',
    'EM-03': 'inbox vs spam',
    'EM-04': 'inbox vs spam',
    'EM-05': 'inbox vs spam',
    'EM-06': 'inbox vs spam',
};
const notApplicable = {};

const byCase = new Map();
for (const r of records) {
    const key = r.case;
    if (!byCase.has(key)) byCase.set(key, []);
    byCase.get(key).push(r);
}

const dest = 'docs/qa/run-1';
rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });
const copied = new Set();
function keep(shot) {
    if (!shot || !existsSync(shot) || copied.has(shot))
        return shot && copied.has(shot)
            ? shot.replace(/^.*shots\//, `${dest}/`).replace(/\//g, '/')
            : null;
    const name = shot
        .replace(/^storage\/playwright\/qa\/shots\//, '')
        .replace(/\//g, '__');
    copyFileSync(shot, `${dest}/${name}`);
    copied.add(shot);
    return `${dest}/${name}`;
}

function cell(list, device, locale) {
    const hits = list.filter((r) => r.device === device && r.locale === locale);
    if (!hits.length) return '·';
    return hits.some((r) => r.status === 'fail') ? '✗' : '✓';
}

function row(id, title, list) {
    const cells = combos.map(([d, l]) => cell(list, d, l));
    const fails = list.filter((r) => r.status === 'fail');
    const sample =
        list.find(
            (r) => r.device === 'android' && r.locale === 'ar' && r.shot,
        ) ?? list.find((r) => r.shot);
    const evidence = [
        ...fails
            .map((f) => keep(f.shot))
            .filter(Boolean)
            .map(
                (p) => `[✗ ${p.split('/').pop()}](${p.replace(/^docs\//, '')})`,
            ),
        sample
            ? `[${sample.device}-${sample.locale}](${(keep(sample.shot) ?? '').replace(/^docs\//, '')})`
            : '',
    ]
        .filter(Boolean)
        .join(' ');
    return `| ${id} | ${title} | ${cells.join(' | ')} | ${evidence} |`;
}

const areas = {};
let uatPass = 0,
    uatFail = 0,
    uatHand = 0,
    uatNa = 0;
const lines = [];
for (const c of cases) {
    const list = byCase.get(c.id) ?? [];
    const area = c.id.slice(0, 2);
    areas[area] ??= {
        cells: 0,
        pass: 0,
        fail: 0,
        cases: 0,
        casesFail: 0,
        hand: 0,
    };
    if (notApplicable[c.id]) {
        uatNa++;
        lines.push(
            `| ${c.id} | ${c.title} | ${combos.map(() => '—').join(' | ')} | n/a: ${notApplicable[c.id]} |`,
        );
        continue;
    }
    if (!list.length) {
        uatHand++;
        areas[area].hand++;
        lines.push(
            `| ${c.id} | ${c.title} | ${combos.map(() => '✋').join(' | ')} | hand check: ${hand[c.id] ?? 'not automated'} |`,
        );
        continue;
    }
    areas[area].cases++;
    const cells = combos
        .map(([d, l]) => cell(list, d, l))
        .filter((x) => x !== '·');
    areas[area].cells += cells.length;
    areas[area].pass += cells.filter((x) => x === '✓').length;
    areas[area].fail += cells.filter((x) => x === '✗').length;
    if (cells.includes('✗')) {
        areas[area].casesFail++;
        uatFail++;
    } else {
        uatPass++;
    }
    if (hand[c.id]) areas[area].hand++;
    lines.push(
        row(
            c.id,
            c.title + (hand[c.id] ? ` (+ hand: ${hand[c.id]})` : ''),
            list,
        ),
    );
}

const extraIds = [...byCase.keys()]
    .filter(
        (k) =>
            !cases.some((c) => c.id === k) &&
            !/^HY-(CONSOLE|HTTP|NAVABORT)$/.test(k) &&
            !k.startsWith('EM-SCORE') &&
            k !== 'WK-WEBGL-TIER',
    )
    .sort((a, b) => a.localeCompare(b));
const extra = extraIds.map((id) => row(id, '', byCase.get(id)));

const hygiene = records.filter((r) => /^HY-(CONSOLE|HTTP)$/.test(r.case));
const hygieneFails = hygiene.filter((r) => r.status === 'fail');
const navAborts = records.filter((r) => r.case === 'HY-NAVABORT');
const scores = records
    .filter((r) => r.case.startsWith('EM-SCORE'))
    .map((r) => `- ${r.case.replace('EM-SCORE-', '')}: ${r.note}`);
const tiers = records
    .filter((r) => r.case === 'WK-WEBGL-TIER')
    .map((r) => `- ${r.device} ${r.locale}: ${r.note}`);

const commit = process.env.QA_COMMIT ?? '?';

const summary = Object.entries(areas).map(
    ([a, s]) =>
        `| ${a} | ${s.cases} | ${s.cases - s.casesFail} | ${s.casesFail} | ${s.pass} | ${s.fail} | ${s.hand} |`,
);

const md = `# QA run 1 — the UAT checklist by machine (P10a-QA)

Generated by \`scripts/qa/report.mjs\` from \`storage/playwright/qa/records.jsonl\` (the run of \`scripts/qa/run.sh\`,
\`playwright.qa.config.ts\`) at commit \`${commit}\`, ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC.
Local **production build** (Vite stopped, \`build:ssr\`, Inertia SSR), demo data reseeded, Mailpit.

Devices (the sheet's columns): **And** = Chromium 390×844, touch, Android UA · **iPh** = WebKit, iPhone 13 (390×844) ·
**Chr / Saf / FF** = Chromium / WebKit / Firefox at 1440×900. Each in Arabic (AR) and English (EN).
Cells: ✓ pass · ✗ fail · · not run there · ✋ hand check only · — not applicable.
Evidence: one screenshot per case and every failure's, in \`docs/qa/run-1/\`; the full set (every case × device × language)
stays local in \`storage/playwright/qa/shots/\` (gitignored).

## Summary by area

| Area | Cases automated | All ✓ | Any ✗ | Cells ✓ | Cells ✗ | Needs a hand check |
|---|--:|--:|--:|--:|--:|--:|
${summary.join('\n')}

UAT cases: **${uatPass} pass everywhere they ran**, **${uatFail} with a failure**, ${uatHand} hand-check only, ${uatNa} not applicable (of ${cases.length}).
Hygiene (per test, console errors / 4xx–5xx of the store's origin): **${hygiene.length - hygieneFails.length} clean, ${hygieneFails.length} with findings**.

${findings}

## UAT cases

${head}
${rule}
${lines.join('\n')}

## Extra checks (asked for this run)

HY-CRAWL every page (sitemap + account + sign-in/up + cart + checkout + a 404; admin on Chrome AR) · HY-EARLY-* forms sent
before hydration with the JS held 6 s · KB-CHECKOUT keyboard only · WK-VIEWPORT / WK-VT / WK-WEBGL engine checks ·
EM-RENDER-* every e-mail kind.

${head}
${rule}
${extra.join('\n')}

### E-mail HTML compatibility (Mailpit html-check)

${scores.join('\n') || '- none recorded'}

### 3D tier decided per device (headless: software GL in Chromium/Firefox, none or limited in WebKit)

${tiers.join('\n') || '- none recorded'}

### Hygiene findings (per test)

${hygieneFails.map((r) => `- ${r.case} ${r.device}-${r.locale} «${r.test}»: ${r.error}`).join('\n') || '- none'}

### WebKit navigation-cancel messages (not counted as errors)

${navAborts.length} tests logged a request or module import cancelled by a page change (WebKit words it "Load failed" /
"access control checks"); an import that really fails would also show as a 4xx/5xx above.
`;

writeFileSync('docs/QA-RUN-1.md', md);
console.log(
    `docs/QA-RUN-1.md: ${records.length} records, ${uatPass} pass / ${uatFail} fail / ${uatHand} hand / ${uatNa} n/a; ${copied.size} screenshots kept`,
);
