<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use Symfony\Component\HttpFoundation\Response;

/**
 * The Filament panel defaults to Arabic regardless of the storefront's
 * default locale (which becomes an owner setting in P02).
 */
class SetAdminLocale
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        App::setLocale((string) config('app.admin_locale', 'ar'));

        return $next($request);
    }
}
