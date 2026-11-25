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

/**
 * Runs scripts/deploy/rollback.sh in a scratch checkout with a fake `docker` (logs every call and,
 * like `docker compose exec/run`, reads its stdin) and a fake `curl` (answers 200).
 *
 * @param  list<string>  $arguments
 * @return array{exit: int|null, output: string, log: string, current: string, previous: string}
 */
function runRollback(array $arguments, string $stdin): array
{
    $root = sys_get_temp_dir().'/rollback-'.bin2hex(random_bytes(4));
    File::ensureDirectoryExists("{$root}/bin");
    File::ensureDirectoryExists("{$root}/.deploy");
    File::put("{$root}/.env.production", "DB_DATABASE=amoris\nAPP_DOMAIN=localhost\nHTTP_PORT=80\n");
    chmod("{$root}/.env.production", 0600);
    File::put("{$root}/.deploy/current", "bbbbbbbbbbbb\n");
    File::put("{$root}/.deploy/previous", "aaaaaaaaaaaa\n");
    File::put("{$root}/.deploy/predeploy-bbbbbbbbbbbb.dump", 'DUMP-BYTES');
    File::put("{$root}/bin/docker", <<<'SH'
        #!/bin/sh
        echo "AMORIS_TAG=${AMORIS_TAG:-} docker $*" >> "$FAKE_LOG"
        case "$*" in *" exec "*|*" run "*) [ -t 0 ] || { echo "  stdin:" >> "$FAKE_LOG"; cat >> "$FAKE_LOG"; echo >> "$FAKE_LOG"; } ;; esac
        case "$*" in *"ps --status running -q app"*) echo container-id ;; esac
        exit 0
        SH);
    File::put("{$root}/bin/curl", "#!/bin/sh\nprintf 200\n");
    chmod("{$root}/bin/docker", 0755);
    chmod("{$root}/bin/curl", 0755);

    $process = new Process(['bash', base_path('scripts/deploy/rollback.sh'), ...$arguments], $root, [
        'AMORIS_ROOT' => $root,
        'FAKE_LOG' => "{$root}/docker.log",
        'PATH' => "{$root}/bin:/usr/local/bin:/usr/bin:/bin",
    ]);
    $process->setInput($stdin);
    $process->setTimeout(30);
    $process->run();

    $result = [
        'exit' => $process->getExitCode(),
        'output' => $process->getOutput().$process->getErrorOutput(),
        'log' => File::exists("{$root}/docker.log") ? File::get("{$root}/docker.log") : '',
        'current' => trim(File::get("{$root}/.deploy/current")),
        'previous' => trim(File::get("{$root}/.deploy/previous")),
    ];
    File::deleteDirectory($root);

    return $result;
}

/**
 * Asserts that each needle occurs in $haystack after the previous one.
 *
 * @param  list<string>  $needles
 */
function expectInOrder(string $haystack, array $needles): void
{
    $offset = 0;
    foreach ($needles as $needle) {
        $position = strpos($haystack, $needle, $offset);
        expect($position)->not->toBeFalse("missing, or out of order: {$needle}");
        $offset = (int) $position + strlen($needle);
    }
}

test('rollback --restore-db: RESTORE piped in is read before any docker call, and the dump goes into a fresh database that replaces the old one by name', function () {
    $run = runRollback(['--restore-db'], "RESTORE\n");

    expect($run['exit'])->toBe(0, $run['output'])
        ->and($run['log'])->not->toContain('RESTORE')       // no docker call swallowed the answer
        ->and($run['log'])->not->toContain('--clean')
        ->and($run['current'])->toBe('aaaaaaaaaaaa')
        ->and($run['previous'])->toBe('bbbbbbbbbbbb');

    expectInOrder($run['log'], [
        'php artisan down',
        'stop app queue scheduler',
        'createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" amoris_restore',
        "pg_restore -U \"\$POSTGRES_USER\" -d amoris_restore --no-owner --no-privileges --single-transaction --exit-on-error\n  stdin:\nDUMP-BYTES",
        'ALTER DATABASE "amoris" RENAME TO "amoris_pre_rollback_',
        'ALTER DATABASE amoris_restore RENAME TO "amoris";',
        'AMORIS_TAG=aaaaaaaaaaaa docker compose -f docker-compose.prod.yml --env-file .env.production up -d --wait',
        'php artisan up',
    ]);
});

test('rollback --restore-db without the word RESTORE changes nothing (the store is never taken down)', function () {
    $run = runRollback(['--restore-db'], '');

    expect($run['exit'])->not->toBe(0)
        ->and($run['output'])->toContain('cancelled')
        ->and($run['log'])->not->toContain('artisan down')
        ->and($run['log'])->not->toContain('pg_restore')
        ->and($run['current'])->toBe('bbbbbbbbbbbb');
});

test('a code-only rollback switches the containers to the previous release and leaves the database alone', function () {
    $run = runRollback([], '');

    expect($run['exit'])->toBe(0, $run['output'])
        ->and($run['log'])->not->toContain('pg_restore')
        ->and($run['log'])->not->toContain('ALTER DATABASE')
        ->and($run['log'])->toContain('AMORIS_TAG=aaaaaaaaaaaa docker compose -f docker-compose.prod.yml --env-file .env.production up -d --wait')
        ->and($run['current'])->toBe('aaaaaaaaaaaa');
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
