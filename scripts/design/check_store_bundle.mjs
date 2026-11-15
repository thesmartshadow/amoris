#!/usr/bin/env node
// P04 DoD: no design-lab code in the storefront's production bundle. Walks the Vite manifest
// from each store page entry (static + dynamic imports, i.e. everything a store page can
// ever load) and greps every chunk for lab-only markers. Exit 1 on any hit.
//   node scripts/design/check_store_bundle.mjs [public/build/manifest.json]
import { readFileSync } from 'node:fs';

const manifestPath = process.argv[2] ?? 'public/build/manifest.json';
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const base = manifestPath
    .replace(/manifest\.json$/, '')
    .replace(/\.vite\/$/, '');
const entries = Object.keys(manifest).filter(
    (k) =>
        k.startsWith('resources/js/pages/store/') ||
        k === 'resources/js/app.tsx',
);
const markers = [
    '__nightStore',
    '__nightThree',
    '__nightFilm',
    'window.__night',
    'phone-perf',
    'amoris.lab.experience',
    'amoris.night.perf',
    'amoris.night.debug',
    'design-lab',
    'houseNotes',
    'Coco Mademoiselle',
    'PerfHud',
    'telemetry',
];
const seen = new Set();
const queue = [...entries];
while (queue.length) {
    const key = queue.shift();
    if (seen.has(key) || !manifest[key]) continue;
    seen.add(key);
    queue.push(
        ...(manifest[key].imports ?? []),
        ...(manifest[key].dynamicImports ?? []),
    );
}
let hits = 0;
let bytes = 0;
for (const key of seen) {
    const file = manifest[key].file;
    const code = readFileSync(`${base}${file}`, 'utf8');
    bytes += code.length;
    for (const m of markers) {
        if (code.includes(m)) {
            hits++;
            console.log(`HIT ${m} in ${file} (${key})`);
        }
    }
}
console.log(
    `${seen.size} chunks reachable from ${entries.length} store entries, ${(bytes / 1024).toFixed(0)} KB, ${hits} lab markers`,
);
process.exit(hits ? 1 : 0);
