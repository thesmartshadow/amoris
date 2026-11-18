<?php

use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Governorate;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Testing\TestResponse;

/*
 * P07 checkout test helpers (shared by tests/Feature/Checkout, Cart and Concurrency).
 */

/**
 * Write owner settings (DOMAIN §9) for the test.
 *
 * @param  class-string  $class
 * @param  array<string, mixed>  $values
 */
function setSettings(string $class, array $values): void
{
    $settings = app($class);
    foreach ($values as $key => $value) {
        $settings->{$key} = $value;
    }
    $settings->save();
}

/**
 * The user's cart holding these lines (written directly: AddToCart has its own tests).
 *
 * @param  list<array{0: ProductVariant, 1: int}>  $lines
 */
function cartWith(User $user, array $lines): Cart
{
    $cart = Cart::query()->where('user_id', $user->id)->first()
        ?? Cart::unguarded(fn () => Cart::query()->create(['user_id' => $user->id]));
    foreach ($lines as [$variant, $qty]) {
        (new CartItem)->forceFill([
            'cart_id' => $cart->id,
            'variant_id' => $variant->id,
            'qty' => $qty,
            'price_seen' => $variant->price,
        ])->save();
    }

    return $cart;
}

/** One size of a product on sale: [price, stock]. */
function onSale(int $price = 50_000, int $stock = 5, int $ml = 50): ProductVariant
{
    return perfume([], [$ml => [$price, $stock]])->variants()->sole();
}

/**
 * The checkout page's props for the signed-in user.
 *
 * @return array<string, mixed>
 */
function checkoutPage(string $locale = 'ar'): array
{
    return test()->get("/{$locale}/checkout")->assertOk()->inertiaProps();
}

/**
 * A checkout submission built from the page the customer saw: a new address in `$governorate`
 * (the first one offered by default) and the quote shown for it.
 *
 * @param  array<string, mixed>  $page
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function checkoutPayload(array $page, array $overrides = [], ?Governorate $governorate = null): array
{
    $offered = collect($page['governorates']);
    $chosen = $governorate !== null ? $offered->firstWhere('id', $governorate->id) : $offered->first();

    return [
        'idempotency_key' => $page['idempotencyKey'],
        'recipient_name' => 'زينب علي',
        'phone' => '07701234567',
        'governorate_id' => $chosen['id'],
        'area' => 'الحلة',
        'address_line' => 'شارع ٤٠، قرب مول BDC',
        'customer_note' => null,
        'quote' => $chosen['quote'],
        ...$overrides,
    ];
}

/**
 * Load the checkout page, then submit it as shown (plus overrides).
 *
 * @param  array<string, mixed>  $overrides
 */
function submitCheckout(array $overrides = [], ?Governorate $governorate = null, string $locale = 'ar'): TestResponse
{
    $page = checkoutPage($locale);

    return test()->post("/{$locale}/checkout", checkoutPayload($page, $overrides, $governorate));
}
