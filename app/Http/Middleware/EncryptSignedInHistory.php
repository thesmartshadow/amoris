<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

/**
 * P09 (audit S10): signed-in pages keep their browser-history entries encrypted, so Back after
 * signing out on a shared phone shows nothing (the key is dropped at logout).
 *
 * P10a-fixes: the browser encrypts with crypto.subtle, which exists only in a secure context
 * (HTTPS, localhost). The plain-http LAN phone preview is not one, and there Inertia's history
 * queue hung on the first signed-in page (docs/qa/p10a-fixes/ROOT-CAUSE.md). The LAN-preview
 * profile turns the encryption off; `amoris.security.lan_preview` is always false in production.
 */
final class EncryptSignedInHistory
{
    public function handle(Request $request, Closure $next): Response
    {
        Inertia::encryptHistory(! config('amoris.security.lan_preview'));

        return $next($request);
    }
}
