<?php

use App\Filament\Support\AmorisPalette;

/**
 * The panel's foil and wine stops are the design tokens, not copies that drift.
 */
function tokenValue(string $name): string
{
    $tokens = (string) file_get_contents(__DIR__.'/../../resources/css/tokens.css');
    preg_match('/--'.preg_quote($name, '/').':\s*(#[0-9a-f]{6});/i', $tokens, $match);

    return strtolower($match[1] ?? 'missing');
}

test('the admin palette uses the foil and wine tokens', function () {
    expect(AmorisPalette::FOIL[300])->toBe(tokenValue('foil-300'))
        ->and(AmorisPalette::FOIL[400])->toBe(tokenValue('foil-400'))
        ->and(AmorisPalette::FOIL[500])->toBe(tokenValue('foil-500'))
        ->and(AmorisPalette::FOIL[600])->toBe(tokenValue('foil-600'))
        ->and(AmorisPalette::FOIL[800])->toBe(tokenValue('foil-ink'))
        ->and(AmorisPalette::WINE[500])->toBe(tokenValue('wine-600'))
        ->and(AmorisPalette::WINE[600])->toBe(tokenValue('wine-800'))
        ->and(AmorisPalette::WINE[700])->toBe(tokenValue('wine-900'))
        ->and(AmorisPalette::WINE[950])->toBe(tokenValue('wine-950'));
});

test('the admin theme css mirrors the tokens it names', function () {
    $theme = (string) file_get_contents(__DIR__.'/../../resources/css/filament/admin/theme.css');

    foreach (['foil-500', 'foil-ink', 'navy-900'] as $token) {
        preg_match('/--amoris-'.$token.':\s*(#[0-9a-f]{6});/i', $theme, $match);
        expect(strtolower($match[1] ?? ''))->toBe(tokenValue($token));
    }
});

test('admin translation files have the same keys in arabic and english', function () {
    $flatten = function (array $array, string $prefix = '') use (&$flatten): array {
        $keys = [];
        foreach ($array as $key => $value) {
            $keys = is_array($value) ? [...$keys, ...$flatten($value, "{$prefix}{$key}.")] : [...$keys, "{$prefix}{$key}"];
        }

        return $keys;
    };

    foreach (array_filter(glob(__DIR__.'/../../lang/ar/*.php') ?: [], fn (string $file): bool => basename($file) !== 'validation.php') as $file) {
        $ar = $flatten(require $file);
        $en = $flatten(require str_replace('/lang/ar/', '/lang/en/', $file));

        expect($ar)->toEqualCanonicalizing($en);
    }
});
