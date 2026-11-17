<?php

use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->encryptCookies(except: ['appearance', 'sidebar_state']);

        // Customers (guard web) sign in under the page's locale; a signed-in customer on a guest
        // page (login, register) goes to their account. The admin panel has its own (Filament).
        $locale = fn (Request $request): string => in_array($request->segment(1), config('app.supported_locales'), true)
            ? (string) $request->segment(1)
            : app()->getLocale();
        $middleware->redirectGuestsTo(fn (Request $request) => route('login', ['locale' => $locale($request)]));
        $middleware->redirectUsersTo(fn (Request $request) => route('store.account', ['locale' => $locale($request)]));

        $middleware->web(append: [
            HandleAppearance::class,
            HandleInertiaRequests::class,
            // no AddLinkHeadersForPreloadedAssets (P05 perf): its `Link: modulepreload` header
            // started all the JS before the first paint; App\Http\Vite\AfterPaintScripts
            // starts it right after instead
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
