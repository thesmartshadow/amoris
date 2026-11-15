<?php

namespace App\Http\Middleware;

use App\Enums\Locale;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use Symfony\Component\HttpFoundation\Response;

/**
 * The Filament panel is Arabic by default regardless of the storefront's default locale; an admin
 * may switch to English for their session (SwitchAdminLocale).
 */
class SetAdminLocale
{
    public const string SESSION_KEY = 'admin_locale';

    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $chosen = $request->hasSession() ? $request->session()->get(self::SESSION_KEY) : null;
        $locale = is_string($chosen) && Locale::tryFrom($chosen) !== null
            ? $chosen
            : (string) config('app.admin_locale', 'ar');

        App::setLocale($locale);

        return $next($request);
    }
}
