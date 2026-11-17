<?php

namespace App\Http\Controllers\Store;

use App\Http\Controllers\Controller;
use App\Settings\DisplaySettings;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * An unprefixed starter-kit URL (`/login`, `/dashboard`, `/settings/...`) → the same page under
 * the owner's default locale. The target is a fixed route name from routes/auth.php.
 */
class RedirectToLocalized extends Controller
{
    public function __invoke(Request $request, DisplaySettings $display): RedirectResponse
    {
        $to = $request->route()?->defaults['to'] ?? 'store.home';

        return redirect()->route(is_string($to) ? $to : 'store.home', ['locale' => $display->default_locale->value]);
    }
}
