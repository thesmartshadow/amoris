<?php

test('arabic and english translation files have the same keys', function () {
    $ar = json_decode((string) file_get_contents(__DIR__.'/../../lang/ar.json'), true, flags: JSON_THROW_ON_ERROR);
    $en = json_decode((string) file_get_contents(__DIR__.'/../../lang/en.json'), true, flags: JSON_THROW_ON_ERROR);

    expect(array_keys($ar))->toEqualCanonicalizing(array_keys($en))
        ->and(array_filter($ar, fn ($v) => trim((string) $v) === ''))->toBe([])
        ->and(array_filter($en, fn ($v) => trim((string) $v) === ''))->toBe([]);
});
