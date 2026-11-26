<?php

use App\Domain\Storefront\StoreShell;
use App\Http\Controllers\Account\AddressController;
use App\Http\Controllers\Account\OrderController;
use App\Http\Controllers\Account\ProfileController;
use App\Http\Controllers\Account\ShowAccount;
use App\Http\Controllers\Account\ShowWishlist;
use App\Http\Controllers\Seo\ShowRobots;
use App\Http\Controllers\Seo\ShowSitemap;
use App\Http\Controllers\Store\AddCartItem;
use App\Http\Controllers\Store\CartController;
use App\Http\Controllers\Store\CheckoutController;
use App\Http\Controllers\Store\CountListing;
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
use App\Http\Middleware\EncryptSignedInHistory;
use App\Http\Middleware\NoIndex;
use App\Http\Middleware\SetLocale;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', RedirectToDefaultLocale::class)->name('home');

// P09 SEO
Route::get('sitemap.xml', ShowSitemap::class)->middleware('throttle:30,1')->name('seo.sitemap');
Route::get('robots.txt', ShowRobots::class)->name('seo.robots');

// P09 (audit S8): Filament registers download routes for exports/imports, which this store does not
// use (no tables): they answered 500 to anyone. Registered after Filament's, these win.
Route::get('filament/exports/{export}/download', fn () => abort(404))->name('filament.exports.download');
Route::get('filament/imports/{import}/failed-rows/download', fn () => abort(404))->name('filament.imports.failed-rows.download');

Route::prefix('{locale}')
    ->where(['locale' => implode('|', config('app.supported_locales'))])
    ->middleware(SetLocale::class)
    ->name('store.')
    ->group(function () {
        Route::get('/', ShowHome::class)->name('home');
        // The pour's landing page (P01d) + the listing's filters, sort and pagination (P05).
        Route::get('collections/{gender}', ShowCollection::class)->whereIn('gender', ['men', 'women', 'unisex'])->middleware('throttle:store-browse')->name('collection');
        Route::get('policies/{policy}', ShowPolicy::class)->whereIn('policy', StoreShell::POLICIES)->name('policy');

        // Catalog (P05)
        Route::get('products', [ShowListing::class, 'all'])->middleware('throttle:store-browse')->name('products');
        Route::get('products/{product}', ShowProduct::class)->where('product', '[a-z0-9-]+')->name('product');
        Route::get('offers', [ShowListing::class, 'offers'])->middleware('throttle:store-browse')->name('offers');
        Route::get('brands', ShowBrands::class)->name('brands');
        Route::get('brands/{brand}', [ShowListing::class, 'brand'])->where('brand', '[a-z0-9-]+')->middleware('throttle:store-browse')->name('brand');
        Route::get('categories/{category}', [ShowListing::class, 'category'])->where('category', '[a-z0-9-]+')->middleware('throttle:store-browse')->name('category');
        Route::get('search', ShowSearch::class)->middleware('throttle:store-search')->name('search');
        Route::middleware('throttle:store-lookup')->group(function () {
            Route::get('search/suggest', SearchSuggestions::class)->name('search.suggest');
            Route::get('listing/count', CountListing::class)->name('listing.count');
        });
        // blocks on the session: a guest's parallel first adds see one cart token (P05 Later, P07 §9.18)
        Route::post('cart/items', AddCartItem::class)->middleware('throttle:store-write')->block(10, 10)->name('cart.add');
        Route::get('cart', [CartController::class, 'show'])->middleware(NoIndex::class)->name('cart');
        Route::middleware('throttle:store-write')->group(function () {
            Route::patch('cart/items/{variant}', [CartController::class, 'update'])->whereNumber('variant')->name('cart.update');
            Route::delete('cart/items/{variant}', [CartController::class, 'destroy'])->whereNumber('variant')->name('cart.remove');
            Route::post('cart/acknowledge', [CartController::class, 'acknowledge'])->name('cart.acknowledge');
        });

        // Checkout (P07): signed-in customers only; placement is rate limited per customer.
        // P09 (audit S10): signed-in pages keep their history entries encrypted, so Back after
        // signing out on a shared phone shows nothing (the key is dropped at logout)
        Route::middleware(['auth:web', EncryptSignedInHistory::class, NoIndex::class])->group(function () {
            Route::get('checkout', [CheckoutController::class, 'show'])->name('checkout');
            Route::post('checkout', [CheckoutController::class, 'store'])->middleware('throttle:place-order')->name('checkout.store');
            Route::get('checkout/done/{number}', [CheckoutController::class, 'done'])->where('number', '[A-Za-z0-9-]+')->name('checkout.done');
        });
        Route::post('wishlist/{product}', WishlistToggle::class)->where('product', '[a-z0-9-]+')
            ->middleware(['auth:web', 'throttle:store-write'])->name('wishlist.toggle');
        Route::get('wishlist/sign-in', WishlistSignIn::class)->middleware(NoIndex::class)->name('wishlist.sign-in');

        // Customer account (P06): own records only (every lookup is scoped to the signed-in user).
        Route::middleware(['auth:web', EncryptSignedInHistory::class, NoIndex::class])->group(function () {
            Route::get('wishlist', ShowWishlist::class)->name('wishlist');
            Route::prefix('account')->name('account')->group(function () {
                Route::get('/', ShowAccount::class)->name('');
                Route::get('profile', [ProfileController::class, 'edit'])->name('.profile');
                Route::get('addresses', [AddressController::class, 'index'])->name('.addresses');
                Route::get('addresses/new', [AddressController::class, 'create'])->name('.addresses.create');
                Route::get('addresses/{address}/edit', [AddressController::class, 'edit'])->whereNumber('address')->name('.addresses.edit');
                Route::get('orders', [OrderController::class, 'index'])->name('.orders');
                Route::get('orders/{number}', [OrderController::class, 'show'])->where('number', '[A-Za-z0-9-]+')->name('.orders.show');

                Route::middleware('throttle:account-write')->group(function () {
                    Route::put('profile', [ProfileController::class, 'update'])->name('.profile.update');
                    Route::put('password', [ProfileController::class, 'password'])->name('.password.update');
                    Route::post('addresses', [AddressController::class, 'store'])->name('.addresses.store');
                    Route::put('addresses/{address}', [AddressController::class, 'update'])->whereNumber('address')->name('.addresses.update');
                    Route::delete('addresses/{address}', [AddressController::class, 'destroy'])->whereNumber('address')->name('.addresses.destroy');
                    Route::post('addresses/{address}/default', [AddressController::class, 'makeDefault'])->whereNumber('address')->name('.addresses.default');
                    Route::post('addresses/{address}/keep', [AddressController::class, 'keep'])->whereNumber('address')->name('.addresses.keep');
                    Route::post('orders/{number}/cancel', [OrderController::class, 'cancel'])->where('number', '[A-Za-z0-9-]+')->name('.orders.cancel');
                });
            });
        });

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
            // P10a-fixes #2: the collection header edge, A / B (links to the real pages with ?edge=)
            Route::inertia('design-lab/edge', 'design-lab/edge')->name('edge');
            Route::get('design-lab/night/collection/{gender}', fn (string $gender) => Inertia::render('design-lab/night', ['collection' => $gender]))
                ->whereIn('gender', ['men', 'women'])
                ->name('night-collection');
        });
}

// Dev-only tooling (phone telemetry for the night lab): never registered outside local.
if (app()->isLocal()) {
    require __DIR__.'/dev.php';
}

require __DIR__.'/auth.php';
