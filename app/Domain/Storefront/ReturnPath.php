<?php

namespace App\Domain\Storefront;

/**
 * Where a customer goes back to after signing in (P06): only a same-site storefront path
 * (`/ar/...`, `/en/...`) is ever followed — never a full URL, a protocol-relative `//host`,
 * a backslash trick, dot segments or anything outside the storefront (`/admin`). No open redirect.
 */
final class ReturnPath
{
    public static function isStorePath(string $path): bool
    {
        return strlen($path) <= 500
            && preg_match('#^/(ar|en)(/[A-Za-z0-9\-._~%]+)*/?(\?[A-Za-z0-9\-._~%&=,+]*)?$#', $path) === 1
            && ! str_contains($path, '//')
            && ! str_contains(strtolower(rawurldecode($path)), '//')
            && ! str_contains($path, '\\')
            // no dot segments: `/ar/../admin` would resolve outside the storefront
            && preg_match('#(^|/)\.{1,2}(/|\?|$)#', rawurldecode(explode('?', $path, 2)[0])) !== 1;
    }

    /**
     * A stored "intended" URL reduced to its path + query when it is a storefront path of
     * this site; null otherwise (other host, admin panel, auth pages themselves).
     */
    public static function fromUrl(mixed $url): ?string
    {
        if (! is_string($url) || $url === '') {
            return null;
        }

        $parts = parse_url($url);

        if ($parts === false) {
            return null;
        }

        if (isset($parts['host']) && strcasecmp($parts['host'], (string) parse_url((string) config('app.url'), PHP_URL_HOST)) !== 0
            && strcasecmp($parts['host'], request()->getHost()) !== 0) {
            return null;
        }

        $path = ($parts['path'] ?? '/').(isset($parts['query']) ? '?'.$parts['query'] : '');

        if (! self::isStorePath($path) || preg_match('#^/(ar|en)/(login|register|forgot-password|reset-password|logout)(/|\?|$)#', $path) === 1) {
            return null;
        }

        return $path;
    }
}
