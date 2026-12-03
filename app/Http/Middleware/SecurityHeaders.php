<?php

namespace App\Http\Middleware;

use App\Support\Preview;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Vite;
use Symfony\Component\HttpFoundation\Response;

/**
 * P09 (DOMAIN §6.8): security headers on every app response, and a nonce-based CSP on HTML.
 *
 * Store pages: `script-src 'nonce' 'strict-dynamic'` — only the server's nonced inline scripts
 * (pre-paint, after-paint loader) and what they load (Vite modules, their dynamic chunks, the 3D
 * preloader worker) run. Styles allow 'unsafe-inline': SSR prints style="" attributes and
 * libraries (toasts) insert <style> at run time; a style cannot run code.
 * Admin (Filament + Livewire): Alpine evaluates expressions and Livewire runs `@script` blocks
 * with `new Function`, so the panel also needs 'unsafe-eval' (Livewire's CSP-safe build cannot
 * parse Filament's views); the nonce still blocks injected <script> tags.
 * HSTS only in production (and the HTTPS client preview) over HTTPS (local http and LAN phone
 * tests are never pinned).
 */
final class SecurityHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        $csp = config('amoris.security.csp') && ! Vite::isRunningHot();

        if ($csp) {
            Vite::useCspNonce();
        }

        $response = $next($request);

        $headers = $response->headers;
        $headers->set('X-Content-Type-Options', 'nosniff');
        $headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');
        $headers->set('X-Frame-Options', 'DENY');
        $headers->set('Cross-Origin-Opener-Policy', 'same-origin');
        $headers->set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()');

        if (Preview::productionLike() && $request->isSecure()) {
            $headers->set('Strict-Transport-Security', 'max-age='.config('amoris.security.hsts_max_age').'; includeSubDomains');
        }

        // HTML or no type yet (PHP adds text/html later: the unmatched-URL 404, re-audit R4)
        $type = $headers->get('Content-Type');
        if ($csp && ($type === null || str_contains($type, 'text/html'))) {
            $name = config('amoris.security.csp_report_only') ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy';
            $headers->set($name, $this->policy($request, (string) Vite::cspNonce()));
        }

        return $response;
    }

    public function policy(Request $request, string $nonce): string
    {
        $admin = $request->is('admin', 'admin/*', 'livewire*', 'filament/*');

        $directives = [
            'default-src' => "'self'",
            'script-src' => $admin
                ? "'self' 'nonce-{$nonce}' 'unsafe-eval'"
                : "'self' 'nonce-{$nonce}' 'strict-dynamic'",
            'style-src' => "'self' 'unsafe-inline'",
            'img-src' => "'self' data: blob:",
            'font-src' => "'self' data:",
            'connect-src' => "'self'",
            'worker-src' => "'self' blob:",
            'manifest-src' => "'self'",
            'media-src' => "'self'",
            'object-src' => "'none'",
            'base-uri' => "'self'",
            'form-action' => "'self'",
            'frame-ancestors' => "'none'",
        ];

        $policy = implode('; ', array_map(fn (string $name, string $value): string => "{$name} {$value}", array_keys($directives), $directives));

        // only meaningful (and only honoured) on an enforced policy over HTTPS
        if (Preview::productionLike() && $request->isSecure() && ! config('amoris.security.csp_report_only')) {
            $policy .= '; upgrade-insecure-requests';
        }

        return $policy;
    }
}
