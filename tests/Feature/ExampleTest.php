<?php

use App\Enums\Locale;
use App\Settings\DisplaySettings;

test('the root redirects to the default locale', function () {
    $this->get(route('home'))->assertRedirect('/ar');
});

test('the root follows the owner default locale setting', function () {
    $display = app(DisplaySettings::class);
    $display->default_locale = Locale::En;
    $display->save();

    $this->get(route('home'))->assertRedirect('/en');
});
