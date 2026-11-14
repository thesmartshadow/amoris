<?php

use App\Http\Controllers\Store\RedirectToDefaultLocale;
use App\Http\Middleware\SetLocale;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', RedirectToDefaultLocale::class)->name('home');

Route::prefix('{locale}')
    ->where(['locale' => implode('|', config('app.supported_locales'))])
    ->middleware(SetLocale::class)
    ->name('store.')
    ->group(function () {
        Route::inertia('/', 'store/home')->name('home');

        // Design lab (P01): dev-only, never registered outside the local environment.
        if (app()->isLocal()) {
            Route::inertia('design-lab/type', 'design-lab/type')->name('design-lab.type');
            Route::inertia('design-lab/brand', 'design-lab/brand')->name('design-lab.brand');
            Route::get('design-lab/direction/{direction}', fn (string $direction) => Inertia::render('design-lab/direction', ['direction' => $direction]))
                ->whereIn('direction', ['two-boxes'])
                ->name('design-lab.direction');
            Route::inertia('design-lab/components', 'design-lab/components')->name('design-lab.components');
            Route::inertia('design-lab/signature', 'design-lab/signature')->name('design-lab.signature');
            Route::get('design-lab/signature/product/{product}', fn (string $product) => Inertia::render('design-lab/signature-product', ['productId' => $product]))
                ->whereAlphaNumeric('product')
                ->name('design-lab.signature-product');
            Route::inertia('design-lab/night', 'design-lab/night')->name('design-lab.night');
            Route::get('design-lab/night/collection/{gender}', fn (string $gender) => Inertia::render('design-lab/night', ['collection' => $gender]))
                ->whereIn('gender', ['men', 'women'])
                ->name('design-lab.night-collection');
        }
    });

// Dev-only tooling (phone telemetry for the night lab): never registered outside local.
if (app()->isLocal()) {
    require __DIR__.'/dev.php';
}

Route::middleware(['auth'])->group(function () {
    Route::inertia('dashboard', 'dashboard')->name('dashboard');
});

require __DIR__.'/settings.php';
