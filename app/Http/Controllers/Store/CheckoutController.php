<?php

namespace App\Http\Controllers\Store;

use App\Actions\Orders\PlaceOrder;
use App\Domain\Checkout\CheckoutPages;
use App\Domain\Checkout\CheckoutRejected;
use App\Http\Controllers\Controller;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\User;
use App\Settings\AccountSettings;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Checkout (P07, design docs/design/P07-ORDER-DESIGN.md). GET issues the idempotency key (kept in
 * the session until an order is placed, so a reload keeps it); POST places the order and redirects
 * to the success page (POST → redirect → GET: a refresh never resubmits).
 */
class CheckoutController extends Controller
{
    public const string KEY = 'checkout.key';

    public function show(Request $request, CheckoutPages $pages, AccountSettings $accounts): Response|RedirectResponse
    {
        $user = $this->customer($request);
        $locale = app()->getLocale();

        if ($accounts->require_verified_email && ! $user->hasVerifiedEmail()) {
            $request->session()->put('url.intended', route('store.checkout', ['locale' => $locale]));

            return redirect()->route('verification.notice', ['locale' => $locale]);
        }

        $cart = Cart::query()->where('user_id', $user->id)->first();
        if ($cart === null || ! CartItem::query()->where('cart_id', $cart->id)->exists()) {
            return redirect()->route('store.cart', ['locale' => $locale])->with('status', __('store.checkout.cart_empty'));
        }

        $key = $request->session()->get(self::KEY);
        if (! is_string($key) || ! Str::isUuid($key)) {
            $key = (string) Str::uuid();
            $request->session()->put(self::KEY, $key);
        }

        return Inertia::render('store/checkout', $pages->checkout($user, $cart, $key, $locale));
    }

    public function store(Request $request, PlaceOrder $place): RedirectResponse
    {
        $user = $this->customer($request);

        try {
            $order = $place($user, $request->all());
        } catch (CheckoutRejected $rejected) {
            if ($rejected->quoteChange !== null) {
                Inertia::flash('quoteChanged', $rejected->quoteChange);
            }

            throw $rejected;
        }

        $request->session()->forget(self::KEY);
        $done = redirect()->route('store.checkout.done', ['locale' => app()->getLocale(), 'number' => $order->number], 303);

        // a replayed key (an old tab, the back button): say so — anything added since stays in the cart
        return $order->wasRecentlyCreated ? $done : $done->with('status', __('store.checkout.already_placed'));
    }

    public function done(Request $request, CheckoutPages $pages, string $number): Response
    {
        $order = $this->customer($request)->orders()->where('number', $number)->first() ?? abort(404);

        return Inertia::render('store/checkout/done', [
            ...$pages->done($order, app()->getLocale()),
            'status' => $request->session()->get('status'),
        ]);
    }

    private function customer(Request $request): User
    {
        $user = $request->user('web');
        abort_unless($user instanceof User, 403);

        return $user;
    }
}
