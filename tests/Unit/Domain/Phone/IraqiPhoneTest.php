<?php

use App\Domain\Phone\IraqiPhone;

test('accepted spellings normalize to the local 07 form', function (string $input) {
    expect(IraqiPhone::normalize($input))->toBe('07726230304');
})->with([
    'local' => ['07726230304'],
    'international with plus' => ['+9647726230304'],
    'international with spaces' => ['+964 772 623 0304'],
    'international with 00' => ['009647726230304'],
    'country code without plus' => ['9647726230304'],
    'country code and trunk zero' => ['+964 07726230304'],
    'without leading zero' => ['7726230304'],
    'arabic-indic digits' => ['٠٧٧٢٦٢٣٠٣٠٤'],
    'dashes and brackets' => ['(0772) 623-0304'],
]);

test('invalid numbers are rejected', function (string $input) {
    expect(IraqiPhone::normalize($input))->toBeNull();
})->with([
    'landline prefix' => ['07126230304'],
    'too short' => ['0772623030'],
    'too long' => ['077262303041'],
    'letters' => ['0772abc0304'],
    'foreign number' => ['+447726230304'],
    'empty' => [''],
]);

test('every Iraqi mobile operator prefix 073–079 is valid', function (string $prefix) {
    expect(IraqiPhone::normalize($prefix.'12345678'))->toBe($prefix.'12345678');
})->with(['073', '074', '075', '076', '077', '078', '079']);

test('the stored-format pattern does not accept a trailing newline', function () {
    expect(preg_match(IraqiPhone::PATTERN, "07726230304\n"))->toBe(0)
        ->and(preg_match(IraqiPhone::PATTERN, '07726230304'))->toBe(1);
});
