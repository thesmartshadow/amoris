<?php

namespace App\Http\Controllers\Store;

use App\Http\Controllers\Controller;
use App\Settings\DisplaySettings;
use Illuminate\Http\RedirectResponse;

/**
 * `/` → `/{display.default_locale}` (DOMAIN.md D7), an owner setting rather than config.
 */
class RedirectToDefaultLocale extends Controller
{
    public function __invoke(DisplaySettings $display): RedirectResponse
    {
        return redirect()->route('store.home', ['locale' => $display->default_locale->value]);
    }
}
