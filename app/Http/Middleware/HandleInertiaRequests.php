<?php

namespace App\Http\Middleware;

use App\Domain\Checkout\CheckoutPages;
use App\Domain\Storefront\CurrentCart;
use App\Domain\Storefront\StoreShell;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        // Local env only (owner, P04): ?tier=high|mid|low|auto pins the night's quality on any
        // store page so a phone can compare tiers; production never shares the key.
        // P10a-fixes #2: ?edge=ombre (C') / flat (D) draws a lab variant (design-lab/edge links them).
        $nightDev = app()->isLocal()
            ? ['nightDev' => [
                'tier' => in_array($request->query('tier'), ['high', 'mid', 'low', 'auto'], true) ? $request->query('tier') : null,
                'edge' => in_array($request->query('edge'), ['ombre', 'flat'], true) ? $request->query('edge') : null,
            ]]
            : [];

        return [
            ...parent::share($request),
            ...$nightDev,
            'name' => config('app.name'),
            // Closures: resolved after route middleware (SetLocale) has run.
            'locale' => fn () => app()->getLocale(),
            'dir' => fn () => in_array(app()->getLocale(), config('app.rtl_locales'), true) ? 'rtl' : 'ltr',
            // Only what the UI reads (the header and the kit's account pages), never the whole model.
            'auth' => fn () => [
                'user' => ($user = $request->user()) instanceof User
                    ? ['id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'email_verified_at' => $user->email_verified_at?->toISOString()]
                    : null,
            ],
            // the customer's hearted product ids: cards and the product page read their heart
            // from here, so card payloads stay the same for everyone (P06)
            'wishlist' => fn () => ($user = $request->user('web')) instanceof User
                ? $user->wishlistItems()->orderBy('product_id')->pluck('product_id')->all()
                : [],
            'alternates' => fn () => StoreShell::alternates($request),
            'cartCount' => fn () => CurrentCart::count($request),
            // the cart drawer's lines: computed only when the drawer asks for them (partial reload)
            'cartDrawer' => Inertia::optional(fn () => app(CheckoutPages::class)->cart(CurrentCart::find($request), app()->getLocale())),
            // `shell` (store settings for the header, footer and motion gate) is shared by SetLocale
            // and the store error pages, once the request's locale is known: StoreShell::share().
        ];
    }
}
