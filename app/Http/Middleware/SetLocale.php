<?php

namespace App\Http\Middleware;

use App\Domain\Storefront\StoreShell;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\URL;
use Symfony\Component\HttpFoundation\Response;

/**
 * Applies the `{locale}` URL segment (ar|en) to the request. The route
 * constraint guarantees the value is a supported locale.
 */
class SetLocale
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $route = $request->route();
        $locale = $route?->parameter('locale');

        if (is_string($locale)) {
            App::setLocale($locale);
            URL::defaults(['locale' => $locale]);
            // Fortify's own fallback redirects (e.g. a verified customer asking for another
            // verification link) land on the account in this language, not on `/`
            config(['fortify.home' => '/'.$locale.'/account']);
            $route->forgetParameter('locale');
            StoreShell::share();
        }

        return $next($request);
    }
}
