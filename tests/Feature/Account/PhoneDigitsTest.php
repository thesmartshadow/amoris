<?php

use App\Enums\ArabicDigits;
use App\Rules\IraqiMobile;
use App\Settings\DisplaySettings;
use Illuminate\Support\Facades\Validator;

// P09 (a11y A1): the phone error's example number follows the owner's digit setting on Arabic pages.

test('the phone error prints its example in the store\'s digit style', function (string $locale, ArabicDigits $digits, string $expected) {
    $display = app(DisplaySettings::class);
    $display->arabic_digits = $digits;
    $display->save();
    app()->setLocale($locale);

    $message = Validator::make(['phone' => 'nope'], ['phone' => [new IraqiMobile]])->errors()->first('phone');

    expect($message)->toContain($expected);
})->with([
    'arabic, latin digits' => ['ar', ArabicDigits::Latin, '07701234567'],
    'arabic, arabic-indic digits' => ['ar', ArabicDigits::ArabicIndic, '٠٧٧٠١٢٣٤٥٦٧'],
    'english always latin' => ['en', ArabicDigits::ArabicIndic, '07701234567'],
]);
