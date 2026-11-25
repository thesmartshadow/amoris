<?php

use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;

// P10a (Semgrep Guardian, nginx-http2-cve-2026-123007): nginx 1.9.5–1.30.6 and 1.31.0–1.31.8
// mis-count the HTTP/2 send window (heap read/write in the worker). Every nginx image this
// repository runs must be outside those ranges, and no listener may turn HTTP/2 on.

/**
 * Every nginx image pin in the Dockerfiles and compose files, keyed by "file: reference".
 *
 * @return array<string, string>
 */
function nginxImagePins(): array
{
    $files = collect(File::allFiles(base_path('docker')))
        ->map(fn (SplFileInfo $file): string => $file->getPathname())
        ->merge(File::glob(base_path('{compose,docker-compose}*.y*ml'), GLOB_BRACE))
        ->filter(fn (string $path): bool => (bool) preg_match('/(Dockerfile[^\/]*|\.ya?ml)$/', $path));

    $pins = [];
    foreach ($files as $path) {
        preg_match_all(
            '/^\s*(?:FROM|image:)\s+["\']?([\w.\/-]*nginx[\w.\/-]*):(\d+\.\d+\.\d+)/mi',
            File::get($path),
            $matches,
            PREG_SET_ORDER,
        );
        foreach ($matches as [, $image, $version]) {
            $pins[str_replace(base_path().'/', '', $path).": {$image}:{$version}"] = $version;
        }
    }

    return $pins;
}

function nginxHasHttp2WindowBug(string $version): bool
{
    return (version_compare($version, '1.9.5', '>=') && version_compare($version, '1.30.6', '<='))
        || (version_compare($version, '1.31.0', '>=') && version_compare($version, '1.31.8', '<='));
}

test('the affected-range check matches the advisory bounds', function () {
    expect(nginxHasHttp2WindowBug('1.30.6'))->toBeTrue()
        ->and(nginxHasHttp2WindowBug('1.9.5'))->toBeTrue()
        ->and(nginxHasHttp2WindowBug('1.31.8'))->toBeTrue()
        ->and(nginxHasHttp2WindowBug('1.30.7'))->toBeFalse()
        ->and(nginxHasHttp2WindowBug('1.31.9'))->toBeFalse()
        ->and(nginxHasHttp2WindowBug('1.32.0'))->toBeFalse();
});

test('every nginx image (production web image, dev stack) is a release without the HTTP/2 window bug', function () {
    $pins = nginxImagePins();
    $sources = collect(array_keys($pins))->map(fn (string $key): string => Str::before($key, ':'))->unique()->all();

    // never vacuous: both the production web image and the dev stack must be found
    expect($sources)->toContain('docker/prod/Dockerfile', 'compose.yaml');

    $affected = array_keys(array_filter($pins, nginxHasHttp2WindowBug(...)));
    expect($affected)->toBe([], 'nginx releases with CVE-2026-123007: '.implode(', ', $affected));
});

test('no nginx listener turns HTTP/2 on (dev config, production config and its generator)', function () {
    $files = collect([...File::allFiles(base_path('docker/nginx')), ...File::allFiles(base_path('docker/prod/nginx'))]);
    expect($files)->not->toBeEmpty();

    $offending = $files->flatMap(function (SplFileInfo $file): array {
        $lines = preg_split('/\R/', File::get($file->getPathname())) ?: [];

        return collect($lines)
            ->map(fn (string $line): string => preg_replace('/#.*$/', '', $line) ?? $line)
            ->filter(fn (string $line): bool => (bool) preg_match('/\bhttp2\b/i', $line))
            ->map(fn (string $line): string => $file->getFilename().': '.trim($line))
            ->values()
            ->all();
    });

    expect($offending->all())->toBe([]);
});
