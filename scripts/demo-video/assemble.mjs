// Joins title cards and recorded chapters into the delivery MP4s: H.264 High, yuv420p (plays in
// every player and WhatsApp), BT.709, 60 fps CFR, silent, +faststart.
//   node scripts/demo-video/assemble.mjs [store-desktop|store-phone|admin ...]
// → storage/app/demo-video/out/amoris-<video>.mp4
import { execFileSync } from 'node:child_process';
import { readdirSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { OUT } from './lib.mjs';
import { VIDEOS } from './cards.mjs';

const RAW = {
    'store-desktop': 'desktop',
    'store-phone': 'phone',
    admin: 'admin',
};
const NAVY = '0x0e1830';
const OPENING = 3.2; // the opening card carries the disclaimer: long enough to read
const CARD = 1.5;
const FADE = 0.2;

const ff = (args) =>
    execFileSync(
        'ffmpeg',
        ['-hide_banner', '-loglevel', 'error', '-y', ...args],
        { stdio: ['ignore', 'inherit', 'inherit'] },
    );
const duration = (file) =>
    Number(
        execFileSync('ffprobe', [
            '-v',
            'error',
            '-show_entries',
            'format=duration',
            '-of',
            'csv=p=0',
            file,
        ])
            .toString()
            .trim(),
    );

function encodeArgs(size) {
    return [
        '-r',
        '60',
        '-c:v',
        'libx264',
        '-preset',
        'slow',
        '-crf',
        '17',
        '-profile:v',
        'high',
        '-level:v',
        size.h > 1080 ? '5.2' : '4.2',
        '-pix_fmt',
        'yuv420p',
        '-colorspace',
        'bt709',
        '-color_primaries',
        'bt709',
        '-color_trc',
        'bt709',
        '-color_range',
        'tv',
        '-g',
        '120',
        '-bf',
        '2',
        '-an',
    ];
}

const only = process.argv.slice(2);
mkdirSync(join(OUT, 'out'), { recursive: true });

for (const [name, video] of Object.entries(VIDEOS)) {
    if (only.length && !only.includes(name)) continue;
    const raw = join(OUT, 'raw', RAW[name]);
    const chapters = existsSync(raw)
        ? readdirSync(raw)
              .filter((f) => /^\d\d-.+\.mkv$/.test(f))
              .sort()
        : [];
    if (chapters.length !== video.chapters.length) {
        console.error(
            `${name}: ${chapters.length} recorded chapters, ${video.chapters.length} title cards — skipped`,
        );
        continue;
    }
    const phone = video.device === 'phone';
    // phone: the capture is 1080×2338 and Chrome paints 2337 rows; keep an even 1080×2336
    const size = phone ? { w: 1080, h: 2336 } : { w: 1920, h: 1080 };
    const work = join(OUT, 'work', name);
    mkdirSync(work, { recursive: true });
    const toYuv = `scale=${size.w}:${size.h}:force_original_aspect_ratio=disable:out_color_matrix=bt709:out_range=tv:flags=lanczos,format=yuv420p,setsar=1`;
    const parts = [];

    const card = (png, seconds, out) => {
        ff([
            '-loop',
            '1',
            '-framerate',
            '60',
            '-t',
            String(seconds),
            '-i',
            png,
            '-vf',
            `${toYuv},fade=t=in:st=0:d=${FADE}:color=${NAVY},fade=t=out:st=${(seconds - FADE).toFixed(2)}:d=${FADE}:color=${NAVY}`,
            ...encodeArgs(size),
            out,
        ]);
        parts.push(out);
    };

    card(
        join(OUT, 'cards', name, '00.png'),
        OPENING,
        join(work, '00-card.mp4'),
    );
    chapters.forEach((file, i) => {
        const index = String(i + 1).padStart(2, '0');
        card(
            join(OUT, 'cards', name, `${index}.png`),
            CARD,
            join(work, `${index}-a-card.mp4`),
        );
        const src = join(raw, file);
        // the first 0.3 s is the recorder settling: cut; fades meet the cards' navy
        const start = 0.3;
        const len = duration(src) - start;
        const crop = phone ? `crop=${size.w}:${size.h}:0:0,` : '';
        const out = join(work, `${index}-b-${file.replace('.mkv', '.mp4')}`);
        ff([
            '-ss',
            String(start),
            '-i',
            src,
            '-t',
            len.toFixed(3),
            '-vf',
            `${crop}fps=60,${toYuv},fade=t=in:st=0:d=${FADE}:color=${NAVY},fade=t=out:st=${(len - FADE).toFixed(3)}:d=${FADE}:color=${NAVY}`,
            ...encodeArgs(size),
            out,
        ]);
        parts.push(out);
        console.log(`${name}: ${file} ${len.toFixed(1)} s`);
    });

    const list = join(work, 'list.txt');
    writeFileSync(
        list,
        parts.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n') +
            '\n',
    );
    const final = join(OUT, 'out', `amoris-${name}.mp4`);
    ff([
        '-f',
        'concat',
        '-safe',
        '0',
        '-i',
        list,
        '-c',
        'copy',
        '-movflags',
        '+faststart',
        '-an',
        final,
    ]);
    console.log(`→ ${final} (${duration(final).toFixed(1)} s)`);
}
