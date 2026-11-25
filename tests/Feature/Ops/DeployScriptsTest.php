<?php

use Illuminate\Support\Facades\File;
use Symfony\Component\Process\Process;

// P10a deploy scripts (scripts/deploy): the parts that decide something without Docker — the
// placeholder check in preflight and which images the post-deploy prune removes — run here with
// the same grep/awk (mawk, as on Debian/Ubuntu) the server has.

function placeholderPattern(): string
{
    if (preg_match("/^PLACEHOLDER_RE='([^']+)'$/m", File::get(base_path('scripts/deploy/lib.sh')), $match) !== 1) {
        throw new RuntimeException('PLACEHOLDER_RE is missing from scripts/deploy/lib.sh');
    }

    return $match[1];
}

/** Lines of $text that preflight's grep -E would flag. */
function placeholderLines(string $text): string
{
    $process = new Process(['grep', '-E', placeholderPattern()]);
    $process->setInput($text);
    $process->run();

    return $process->getOutput();
}

test('preflight catches every <placeholder> setting of .env.production.example', function () {
    $settings = collect(explode("\n", File::get(base_path('.env.production.example'))))
        ->filter(fn (string $line): bool => ! str_starts_with($line, '#') && preg_match('/<[^<>]+>/', $line) === 1)
        ->values();

    // APP_KEY=<base64:…> and OWNER_PASSWORD=<… 12+ chars; …> slipped through the first pattern
    expect($settings->count())->toBeGreaterThan(20)
        ->and($settings->map(fn (string $line): string => strtok($line, '='))->all())->toContain('APP_KEY', 'OWNER_PASSWORD');

    $missed = $settings->filter(fn (string $line): bool => placeholderLines($line."\n") === '')->values()->all();
    expect($missed)->toBe([]);
});

test('a filled-in copy passes preflight even though its comments still say <…>', function () {
    $example = File::get(base_path('.env.production.example'));
    $filled = collect(explode("\n", $example))
        ->map(fn (string $line): string => str_starts_with($line, '#') ? $line : (string) preg_replace('/<[^<>]+>/', 'filled-value', $line))
        ->implode("\n");

    expect($example)->toContain('fill in'."\n".'# every <…>')
        ->and(placeholderLines($filled))->toBe('');
});

test('the post-deploy prune removes only release images beyond the newest three', function () {
    if (preg_match("/\| awk '([^']*length\\(\\\$1\\)[^']*)'/", File::get(base_path('scripts/deploy/deploy.sh')), $match) !== 1) {
        throw new RuntimeException('the prune awk program is missing from scripts/deploy/deploy.sh');
    }

    // `docker images --format '{{.Tag}} {{.CreatedAt}}'` on a host that also runs the dev stack
    $images = implode("\n", [
        'dev 2026-11-01 10:00:00 +0300 +03',
        'local 2026-11-25 09:23:08 +0300 +03',
        'latest 2026-11-02 10:00:00 +0300 +03',
        'aaaaaaaaaaa1 2026-11-20 10:00:00 +0300 +03',
        'aaaaaaaaaaa2 2026-11-21 10:00:00 +0300 +03',
        'aaaaaaaaaaa3 2026-11-22 10:00:00 +0300 +03',
        'aaaaaaaaaaa4 2026-11-23 10:00:00 +0300 +03',
        'aaaaaaaaaaa5 2026-11-24 10:00:00 +0300 +03',
        'abc123 2026-11-19 10:00:00 +0300 +03',
    ])."\n";

    $process = new Process(['bash', '-c', 'sort -k2 -r | awk "$0"', $match[1]]);
    $process->setInput($images);
    $process->mustRun();

    expect(preg_split('/\R/', trim($process->getOutput())))->toBe(['aaaaaaaaaaa2', 'aaaaaaaaaaa1']);
});
