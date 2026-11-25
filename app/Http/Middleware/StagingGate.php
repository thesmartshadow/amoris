<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * P10a STAGING (APP_STAGING=true): the whole copy sits behind HTTP basic auth (STAGING_USER /
 * STAGING_PASSWORD) — storefront, admin, Livewire, robots, sitemap — except the health check /up
 * (uptime monitor), and every response says `X-Robots-Tag: noindex, nofollow`. nginx applies the
 * same gate to static files. Without both credentials configured nothing is let through.
 */
final class StagingGate
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! config('amoris.staging.enabled')) {
            return $next($request);
        }

        if ($request->is('up')) {
            return $next($request);
        }

        $response = $this->authorised($request)
            ? $next($request)
            : response('Authentication required.', 401, [
                'WWW-Authenticate' => 'Basic realm="AMORIS staging", charset="UTF-8"',
                'Content-Type' => 'text/plain; charset=UTF-8',
                'Cache-Control' => 'no-store',
            ]);

        $response->headers->set('X-Robots-Tag', 'noindex, nofollow');

        return $response;
    }

    private function authorised(Request $request): bool
    {
        $user = config('amoris.staging.user');
        $password = config('amoris.staging.password');

        if (! is_string($user) || $user === '' || ! is_string($password) || $password === '') {
            return false;
        }

        return hash_equals($user, (string) $request->getUser()) && hash_equals($password, (string) $request->getPassword());
    }
}
