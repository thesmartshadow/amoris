<?php

namespace App\Http\Controllers\Store;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * A guest's heart: sign in, then come back to the page they were on. Only a same-site path of
 * the storefront is accepted as the way back (no open redirect); anything else returns home.
 */
class WishlistSignIn extends Controller
{
    public function __invoke(Request $request): RedirectResponse
    {
        $back = $request->query('return');
        $locale = app()->getLocale();
        $safe = is_string($back) && strlen($back) <= 500 && self::isStorePath($back);

        redirect()->setIntendedUrl(url($safe ? $back : "/{$locale}"));

        return redirect()->route('login');
    }

    public static function isStorePath(string $path): bool
    {
        return preg_match('#^/(ar|en)(/[A-Za-z0-9\-._~%]+)*/?(\?[A-Za-z0-9\-._~%&=,+]*)?$#', $path) === 1
            && ! str_contains($path, '//')
            && ! str_contains(strtolower(rawurldecode($path)), '//')
            && ! str_contains($path, '\\')
            // no dot segments: `/ar/../admin` would resolve outside the storefront
            && preg_match('#(^|/)\.{1,2}(/|\?|$)#', rawurldecode(explode('?', $path, 2)[0])) !== 1;
    }
}
