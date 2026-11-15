<?php

use App\Domain\Search\ArabicNormalizer;

test('each DOMAIN §5 rule maps the input to its search form', function (string $input, string $expected) {
    expect(ArabicNormalizer::normalize($input))->toBe($expected);
})->with([
    'tashkeel is removed' => ['عُودٌ مَلَكِيّ', 'عود ملكي'],
    'superscript alef is removed' => ['رحمٰن', 'رحمن'],
    'tatweel is removed' => ['عـــود', 'عود'],
    'alef with hamza above' => ['أمير', 'امير'],
    'alef with hamza below' => ['إثمد', 'اثمد'],
    'alef with madda' => ['آسر', 'اسر'],
    'alef wasla' => ['ٱلعطر', 'العطر'],
    'teh marbuta' => ['زهرة', 'زهره'],
    'alef maksura' => ['ليلى', 'ليلي'],
    'waw with hamza' => ['لؤلؤ', 'لولو'],
    'yeh with hamza' => ['لائق', 'لايق'],
    'arabic-indic digits' => ['١٠٠ مل', '100 مل'],
    'extended arabic-indic digits' => ['۵۰', '50'],
    'latin is lowercased' => ['SAUVAGE Eau', 'sauvage eau'],
    'kurdish/persian yeh and keheh' => ['کیف', 'كيف'],
    'whitespace is collapsed and trimmed' => ["  عود \n  ملكي  ", 'عود ملكي'],
]);

test('normalizing twice gives the same result as normalizing once', function (string $input) {
    $once = ArabicNormalizer::normalize($input);

    expect(ArabicNormalizer::normalize($once))->toBe($once);
})->with([
    'mixed script' => ['أُمِيرَةُ الـعَرَب ١٠٠ ML Édition'],
    'all rules at once' => ['إؤئىةآٱـًٌٍَُِّْ٠١٢۳'],
    'latin only' => ['Oud Wood'],
    'empty' => [''],
]);
