<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * A link the storefront may render as-is: a site-relative path (`/ar/offers`, not `//host`) or an
 * absolute https URL. Never `javascript:`, `data:`, plain http or protocol-relative URLs.
 * With `$httpsOnly`, relative paths are refused too (social profiles, map links).
 */
final class SafeLink implements ValidationRule
{
    public function __construct(private bool $httpsOnly = false) {}

    public static function passes(mixed $value, bool $httpsOnly = false): bool
    {
        if (! is_string($value) || $value === '' || strlen($value) > 500 || preg_match('/[\x00-\x20\x7F\\\\]/', $value) === 1) {
            return false;
        }

        if (! $httpsOnly && str_starts_with($value, '/') && ! str_starts_with($value, '//')) {
            return true;
        }

        $parts = parse_url($value);

        return is_array($parts)
            && strtolower($parts['scheme'] ?? '') === 'https'
            && filter_var($value, FILTER_VALIDATE_URL) !== false
            && ($parts['host'] ?? '') !== ''
            && ! isset($parts['user'])
            && ! isset($parts['pass']);
    }

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! self::passes($value, $this->httpsOnly)) {
            $fail($this->httpsOnly ? 'admin.validation.https_link' : 'admin.validation.safe_link')->translate();
        }
    }
}
