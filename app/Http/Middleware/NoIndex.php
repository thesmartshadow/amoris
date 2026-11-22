<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * P09 SEO: `X-Robots-Tag` on pages that must never appear in search results — cart, checkout,
 * account, wishlist, sign-in pages and the admin. The header also covers redirects and JSON, which
 * the page's <meta name="robots"> cannot. Directives as parameters: `NoIndex::class.':noindex,nofollow'`.
 */
final class NoIndex
{
    public function handle(Request $request, Closure $next, string ...$directives): Response
    {
        $response = $next($request);
        $response->headers->set('X-Robots-Tag', implode(', ', $directives === [] ? ['noindex'] : $directives));

        return $response;
    }
}
