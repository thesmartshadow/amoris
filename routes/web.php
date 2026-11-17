<?php

use App\Domain\Storefront\StoreShell;
use App\Http\Controllers\Store\AddCartItem;
use App\Http\Controllers\Store\CountListing;
use App\Http\Controllers\Store\NotYetAvailable;
use App\Http\Controllers\Store\RedirectToDefaultLocale;
use App\Http\Controllers\Store\SearchSuggestions;
use App\Http\Controllers\Store\ShowBrands;
use App\Http\Controllers\Store\ShowCollection;
use App\Http\Controllers\Store\ShowHome;
use App\Http\Controllers\Store\ShowListing;
use App\Http\Controllers\Store\ShowPolicy;
use App\Http\Controllers\Store\ShowProduct;
use App\Http\Controllers\Store\ShowSearch;
use App\Http\Controllers\Store\WishlistSignIn;
use App\Http\Controllers\Store\WishlistToggle;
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
        // The pour's landing page (P01d) + the listing's filters, sort and pagination (P05).
        Route::get('collections/{gender}', ShowCollection::class)->whereIn('gender', ['men', 'women', 'unisex'])->name('collection');
        Route::get('policies/{policy}', ShowPolicy::class)->whereIn('policy', StoreShell::POLICIES)->name('policy');

        // Catalog (P05)
        Route::get('products', [ShowListing::class, 'all'])->name('products');
        Route::get('products/{product}', ShowProduct::class)->where('product', '[a-z0-9-]+')->name('product');
        Route::get('offers', [ShowListing::class, 'offers'])->name('offers');
        Route::get('brands', ShowBrands::class)->name('brands');
        Route::get('brands/{brand}', [ShowListing::class, 'brand'])->where('brand', '[a-z0-9-]+')->name('brand');
        Route::get('categories/{category}', [ShowListing::class, 'category'])->where('category', '[a-z0-9-]+')->name('category');
        Route::get('search', ShowSearch::class)->name('search');
        Route::middleware('throttle:store-lookup')->group(function () {
            Route::get('search/suggest', SearchSuggestions::class)->name('search.suggest');
            Route::get('listing/count', CountListing::class)->name('listing.count');
        });
        Route::post('cart/items', AddCartItem::class)->middleware('throttle:store-write')->name('cart.add');
        Route::post('wishlist/{product}', WishlistToggle::class)->where('product', '[a-z0-9-]+')
            ->middleware(['auth:web', 'throttle:store-write'])->name('wishlist.toggle');
        Route::get('wishlist/sign-in', WishlistSignIn::class)->name('wishlist.sign-in');

        // Pages of later phases, named now so every link is a route: P06 (wishlist), P07 (cart).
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
