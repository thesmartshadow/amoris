<?php

namespace App\Http\Controllers\Admin;

use App\Enums\Locale;
use App\Http\Controllers\Controller;
use App\Http\Middleware\SetAdminLocale;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * The panel's Arabic/English switch: stores the choice in the admin's session (Arabic stays the
 * default for every new session).
 */
class SwitchAdminLocale extends Controller
{
    public function __invoke(Request $request): RedirectResponse
    {
        $validated = $request->validate(['locale' => ['required', Rule::enum(Locale::class)]]);

        $request->session()->put(SetAdminLocale::SESSION_KEY, $validated['locale']);

        return redirect()->back(fallback: route('filament.admin.pages.dashboard'));
    }
}
