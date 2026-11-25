<?php

use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\SecurityHeaders;
use App\Http\Middleware\StagingGate;
use App\Http\Middleware\TrustProxies;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Session\TokenMismatchException;
use Symfony\Component\HttpKernel\Exception\HttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // P10a: APP_STAGING=true → basic auth on everything but /up, noindex on every response
        $middleware->prepend(StagingGate::class);
        // P09: security headers + the per-request CSP nonce on every response (store, admin, errors;
        // outermost, so the staging 401 carries them too)
        $middleware->prepend(SecurityHeaders::class);
        // P09 (audit S4): proxies from config; only APP_URL's host (and subdomains) answered in
        // production (TrustHosts skips local and tests)
        $middleware->replace(Illuminate\Http\Middleware\TrustProxies::class, TrustProxies::class);
        $middleware->trustHosts();

        $middleware->encryptCookies(except: ['appearance']);

        // Customers (guard web) sign in under the page's locale; a signed-in customer on a guest
        // page (login, register) goes to their account. The admin panel has its own (Filament).
        $locale = fn (Request $request): string => in_array($request->segment(1), config('app.supported_locales'), true)
            ? (string) $request->segment(1)
            : app()->getLocale();
        $middleware->redirectGuestsTo(fn (Request $request) => route('login', ['locale' => $locale($request)]));
        $middleware->redirectUsersTo(fn (Request $request) => route('store.account', ['locale' => $locale($request)]));

        // a password change signs the customer's other sessions out (UpdatePassword →
        // logoutOtherDevices compares the session's password hash on every request)
        $middleware->authenticateSessions();

        $middleware->web(append: [
            HandleAppearance::class,
            HandleInertiaRequests::class,
            // no AddLinkHeadersForPreloadedAssets (P05 perf): its `Link: modulepreload` header
            // started all the JS before the first paint; App\Http\Vite\AfterPaintScripts
            // starts it right after instead
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // back to the form's own page — only on this site (re-audit R10: back() trusts the Referer)
        $backHere = function (Request $request): RedirectResponse {
            $previous = url()->previous();

            return parse_url($previous, PHP_URL_HOST) === $request->getHost()
                ? redirect()->to($previous)
                : redirect()->to('/'.($request->segment(1) === 'en' ? 'en' : 'ar'));
        };

        // the field a storefront form shows a refusal on: the email on auth forms, the cart line's
        // own error on add-to-cart, the checkout's own key, else the first submitted field
        $formField = fn (Request $request, string $fallback): string => match (true) {
            $request->has('email') => 'email',
            $request->routeIs('store.cart.add', 'store.cart.update') => 'cart',
            $request->routeIs('store.checkout.store') => 'checkout',
            default => (string) (array_key_first($request->except(['_token', '_method'])) ?? $fallback),
        };

        // A rate-limited storefront form (sign in, register, reset, account edits) stays on the
        // page: the limit is said next to the field, in the page's language, instead of the
        // 429 page replacing what was typed. Page loads and the admin keep the 429 response.
        $exceptions->render(function (ThrottleRequestsException $e, Request $request) use ($formField, $backHere) {
            if (! $request->header('X-Inertia') || $request->isMethodSafe() || $request->is('admin', 'admin/*', 'livewire*')) {
                return null;
            }

            // the limiter runs before SetLocale (Laravel's middleware priority puts throttle first),
            // so the app is still in its default language here: the page's comes from the URL (P10a-QA D-1)
            return $backHere($request)->withErrors([$formField($request, 'throttle') => __('auth.throttle', ['seconds' => (int) ($e->getHeaders()['Retry-After'] ?? 60)], $request->segment(1) === 'en' ? 'en' : 'ar')]);
        });

        // P09 (a11y A7): an expired storefront form (CSRF token too old, e.g. a phone left open
        // overnight) stays on its page with "refresh and try again" next to the first field,
        // instead of Laravel's English "Page Expired" in a modal. Nothing is processed.
        // (Laravel turns TokenMismatchException into a 419 HttpException before the callbacks)
        $exceptions->render(function (HttpException $e, Request $request) use ($formField, $backHere) {
            if ($e->getStatusCode() !== 419 || ! $e->getPrevious() instanceof TokenMismatchException
                || ! $request->header('X-Inertia') || $request->isMethodSafe() || $request->is('admin', 'admin/*', 'livewire*')) {
                return null;
            }

            return $backHere($request)->withErrors([$formField($request, 'session') => __('store.error.419.body', [], $request->segment(1) === 'en' ? 'en' : 'ar')]);
        });

        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
