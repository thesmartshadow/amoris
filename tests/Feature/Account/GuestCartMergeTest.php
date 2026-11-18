<?php

use App\Domain\Storefront\CurrentCart;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use App\Settings\CommerceSettings;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;

/*
 * Guest cart → customer cart at sign-in and registration (SPEC §7, DOMAIN §4): quantities of a
 * size add up, each line is clamped to min(stock, max_qty_per_line), sizes no longer on sale are
 * dropped, the customer is told what changed, and the guest cart is gone afterwards.
 */

function guestCart(array $lines): string
{
    $token = (string) Str::uuid();
    $cart = Cart::unguarded(fn () => Cart::query()->create(['session_token' => $token]));
    foreach ($lines as [$variant, $qty]) {
        (new CartItem)->forceFill(['cart_id' => $cart->id, 'variant_id' => $variant->id, 'qty' => $qty])->save();
    }

    return $token;
}

function ownCart(User $user, array $lines): void
{
    $cart = Cart::unguarded(fn () => Cart::query()->create(['user_id' => $user->id]));
    foreach ($lines as [$variant, $qty]) {
        (new CartItem)->forceFill(['cart_id' => $cart->id, 'variant_id' => $variant->id, 'qty' => $qty])->save();
    }
}

/** @return array<int, int> variant id => qty */
function cartOf(User $user): array
{
    return CartItem::query()->whereHas('cart', fn ($q) => $q->where('user_id', $user->id))
        ->orderBy('variant_id')->pluck('qty', 'variant_id')->all();
}

function size(Product $product, int $ml): ProductVariant
{
    return $product->variants()->where('size_ml', $ml)->sole();
}

beforeEach(function () {
    $commerce = app(CommerceSettings::class);
    $commerce->max_qty_per_line = 5;
    $commerce->save();
    $this->user = User::factory()->create();
});

function signIn(User $user, string $token): TestResponse
{
    return test()->withSession([CurrentCart::SESSION_KEY => $token])
        ->post('/ar/login', ['email' => $user->email, 'password' => 'password']);
}

test('overlapping sizes add up; new sizes join; the guest cart is deleted', function () {
    $oud = perfume(['slug' => 'oud'], [50 => [50_000, 10], 100 => [90_000, 10]]);
    ownCart($this->user, [[size($oud, 50), 1]]);
    $token = guestCart([[size($oud, 50), 2], [size($oud, 100), 1]]);

    signIn($this->user, $token)->assertInertiaFlashMissing('cartMerged');

    expect(cartOf($this->user))->toBe([size($oud, 50)->id => 3, size($oud, 100)->id => 1])
        ->and(Cart::query()->where('session_token', $token)->exists())->toBeFalse()
        ->and(session(CurrentCart::SESSION_KEY))->toBeNull();
});

test('a merged line is clamped to the stock and the per-line cap, and the customer is told', function () {
    $oud = perfume(['slug' => 'oud'], [50 => [50_000, 3], 100 => [90_000, 20]]);
    ownCart($this->user, [[size($oud, 50), 2], [size($oud, 100), 4]]);
    $token = guestCart([[size($oud, 50), 2], [size($oud, 100), 4]]);

    $response = signIn($this->user, $token);

    expect(cartOf($this->user))->toBe([size($oud, 50)->id => 3, size($oud, 100)->id => 5]);
    $flashed = collect(session('inertia.flash_data')['cartMerged'] ?? []);
    expect($flashed->pluck('reason', 'variant')->all())->toBe([size($oud, 50)->id => 'reduced', size($oud, 100)->id => 'reduced'])
        ->and($flashed->pluck('qty')->all())->toBe([3, 5]);
});

test('sizes no longer on sale are dropped (inactive size, hidden product, sold out) and named', function () {
    $active = perfume(['slug' => 'oud'], [50 => [50_000, 5]]);
    $inactive = perfume(['slug' => 'musk'], [50 => [40_000, 5]]);
    size($inactive, 50)->forceFill(['is_active' => false])->save();
    $hidden = perfume(['slug' => 'rose'], [50 => [40_000, 5]]);
    $hidden->forceFill(['is_active' => false])->save();
    $sold = perfume(['slug' => 'amber'], [50 => [40_000, 0]]);
    $token = guestCart([[size($active, 50), 1], [size($inactive, 50), 1], [size($hidden, 50), 1], [size($sold, 50), 1]]);

    signIn($this->user, $token);

    expect(cartOf($this->user))->toBe([size($active, 50)->id => 1]);
    $flashed = collect(session('inertia.flash_data')['cartMerged'] ?? []);
    expect($flashed)->toHaveCount(3)
        ->and($flashed->pluck('reason')->unique()->values()->all())->toBe(['removed']);
});

test('a guest cart survives registering and joins the new account at its first sign-in', function () {
    Notification::fake();
    $oud = perfume(['slug' => 'oud'], [50 => [50_000, 5]]);
    $token = guestCart([[size($oud, 50), 2]]);

    $this->withSession([CurrentCart::SESSION_KEY => $token])->post('/ar/register', [
        'name' => 'زبون جديد', 'email' => 'new@example.com', 'password' => 'password',
    ])->assertSessionHasNoErrors();
    expect(session(CurrentCart::SESSION_KEY))->toBe($token);

    $this->post('/ar/login', ['email' => 'new@example.com', 'password' => 'password']);

    expect(cartOf(User::query()->where('email', 'new@example.com')->sole()))->toBe([size($oud, 50)->id => 2]);
});

test('without a guest cart nothing changes', function () {
    $oud = perfume(['slug' => 'oud'], [50 => [50_000, 5]]);
    ownCart($this->user, [[size($oud, 50), 2]]);

    $this->post('/ar/login', ['email' => $this->user->email, 'password' => 'password']);

    expect(cartOf($this->user))->toBe([size($oud, 50)->id => 2]);
});
