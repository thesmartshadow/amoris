<?php

test('arabic and english translation files have the same keys', function () {
    $ar = json_decode((string) file_get_contents(__DIR__.'/../../lang/ar.json'), true, flags: JSON_THROW_ON_ERROR);
    $en = json_decode((string) file_get_contents(__DIR__.'/../../lang/en.json'), true, flags: JSON_THROW_ON_ERROR);

    expect(array_keys($ar))->toEqualCanonicalizing(array_keys($en))
        ->and(array_filter($ar, fn ($v) => trim((string) $v) === ''))->toBe([])
        ->and(array_filter($en, fn ($v) => trim((string) $v) === ''))->toBe([]);
});

test('every store.* message the server sends exists in the translations', function () {
    $ar = json_decode((string) file_get_contents(__DIR__.'/../../lang/ar.json'), true, flags: JSON_THROW_ON_ERROR);
    $used = [];

    $files = new RecursiveIteratorIterator(new RecursiveDirectoryIterator(__DIR__.'/../../app'));
    foreach ($files as $file) {
        if ($file->getExtension() === 'php') {
            preg_match_all("/__\\('(store\\.[a-z0-9_.]*[a-z0-9_])'/", (string) file_get_contents($file->getPathname()), $matches);
            array_push($used, ...$matches[1]);
        }
    }

    expect($used)->not->toBeEmpty()
        ->and(array_values(array_diff(array_unique($used), array_keys($ar))))->toBe([]);
});
