<?php

namespace App\Http\Middleware;

use Illuminate\Http\Middleware\TrustProxies as Middleware;

/**
 * P09 (audit S4): which proxies may set X-Forwarded-For/Proto/Host comes from config
 * (`amoris.security.trusted_proxies`, env TRUSTED_PROXIES), read per request, so the real client
 * IP reaches the rate limits behind the production proxy and nobody else can forge it.
 */
final class TrustProxies extends Middleware
{
    /**
     * @return array<int, string>|string|null
     */
    protected function proxies()
    {
        $value = trim((string) config('amoris.security.trusted_proxies'));

        if ($value === '') {
            return null;
        }

        return $value === '*' ? '*' : array_values(array_filter(array_map('trim', explode(',', $value))));
    }
}
