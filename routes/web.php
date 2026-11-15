<?php

use App\Domain\Storefront\StoreShell;
use App\Http\Controllers\Store\NotYetAvailable;
use App\Http\Controllers\Store\RedirectToDefaultLocale;
use App\Http\Controllers\Store\ShowCollection;
use App\Http\Controllers\Store\ShowHome;
use App\Http\Controllers\Store\ShowPolicy;
use App\Http\Middleware\SetLocale;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', RedirectToDefaultLocale::class)->name('home');

Route::prefix('{locale}')
    ->where(['locale' => implode('|', config('app.supported_locales'))])
    ->middleware(SetLocale::class)
    ->name('store.')
    ->group(function () {
        Route::get('/', ShowHome::class)->name('home');
        // The pour's landing page (P01d); P05 adds filters, sort and pagination to this route.
        Route::get('collections/{gender}', ShowCollection::class)->whereIn('gender', ['men', 'women', 'unisex'])->name('collection');
        Route::get('policies/{policy}', ShowPolicy::class)->whereIn('policy', StoreShell::POLICIES)->name('policy');

        // Named now so every storefront link is a route; pages arrive in P05 (product, search,
        // brand, category), P06 (wishlist) and P07 (cart).
        Route::get('products/{product}', NotYetAvailable::class)->where('product', '[a-z0-9-]+')->name('product');
        Route::get('search', NotYetAvailable::class)->name('search');
        Route::get('brands', NotYetAvailable::class)->name('brands');
        Route::get('offers', NotYetAvailable::class)->name('offers');
        Route::get('brands/{brand}', NotYetAvailable::class)->where('brand', '[a-z0-9-]+')->name('brand');
        Route::get('categories/{category}', NotYetAvailable::class)->where('category', '[a-z0-9-]+')->name('category');
        Route::get('wishlist', NotYetAvailable::class)->name('wishlist');
        Route::get('cart', NotYetAvailable::class)->name('cart');

    });

// Design lab (P01): dev-only, never registered outside the local environment. Its own route
// names (`design-lab.*`, not `store.*`), so the storefront's generated route helpers never
// carry lab URLs.
if (app()->isLocal()) {
    Route::prefix('{locale}')
        ->where(['locale' => implode('|', config('app.supported_locales'))])
        ->middleware(SetLocale::class)
        ->name('design-lab.')
        ->group(function () {
            Route::inertia('design-lab/type', 'design-lab/type')->name('type');
            Route::inertia('design-lab/brand', 'design-lab/brand')->name('brand');
            Route::get('design-lab/direction/{direction}', fn (string $direction) => Inertia::render('design-lab/direction', ['direction' => $direction]))
                ->whereIn('direction', ['two-boxes'])
                ->name('direction');
            Route::inertia('design-lab/components', 'design-lab/components')->name('components');
            Route::inertia('design-lab/signature', 'design-lab/signature')->name('signature');
            Route::get('design-lab/signature/product/{product}', fn (string $product) => Inertia::render('design-lab/signature-product', ['productId' => $product]))
                ->whereAlphaNumeric('product')
                ->name('signature-product');
            Route::inertia('design-lab/night', 'design-lab/night')->name('night');
            Route::get('design-lab/night/collection/{gender}', fn (string $gender) => Inertia::render('design-lab/night', ['collection' => $gender]))
                ->whereIn('gender', ['men', 'women'])
                ->name('night-collection');
        });
}

// Dev-only tooling (phone telemetry for the night lab): never registered outside local.
if (app()->isLocal()) {
    require __DIR__.'/dev.php';
}

Route::middleware(['auth'])->group(function () {
    Route::inertia('dashboard', 'dashboard')->name('dashboard');
});

require __DIR__.'/settings.php';
