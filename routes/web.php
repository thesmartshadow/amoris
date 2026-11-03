<?php

use App\Http\Middleware\SetLocale;
use Illuminate\Support\Facades\Route;

Route::redirect('/', '/'.config('app.locale'))->name('home');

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
        }
    });

Route::middleware(['auth'])->group(function () {
    Route::inertia('dashboard', 'dashboard')->name('dashboard');
});

require __DIR__.'/settings.php';
