<?php

use App\Domain\Storefront\CurrentCart;
use App\Models\Brand;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\ProductVariant;
use App\Models\User;
use App\Settings\CommerceSettings;
use Inertia\Testing\AssertableInertia as Assert;

function sizeVariant(string $slug, int $ml): ProductVariant
{
    return ProductVariant::query()->whereHas('product', fn ($q) => $q->where('slug', $slug))->where('size_ml', $ml)->firstOrFail();
}

test('a guest add creates the session cart and the header count follows', function () {
    perfume(['slug' => 'oud'], [50 => [50_000, 5]]);
    $variant = sizeVariant('oud', 50);

    $this->from('/en/products/oud')->post('/en/cart/items', ['variant' => $variant->id, 'qty' => 2])
        ->assertRedirect('/en/products/oud')
        ->assertSessionHasNoErrors();

    $token = session(CurrentCart::SESSION_KEY);
    $cart = Cart::query()->where('session_token', $token)->firstOrFail();
    expect($cart->user_id)->toBeNull()
        ->and(CartItem::query()->where('cart_id', $cart->id)->sole()->qty)->toBe(2);

    $this->post('/en/cart/items', ['variant' => $variant->id, 'qty' => 1]);
    expect(CartItem::query()->where('cart_id', $cart->id)->sole()->qty)->toBe(3)
        ->and(Cart::query()->count())->toBe(1);

    $this->get('/en/products/oud')->assertInertia(fn (Assert $page) => $page->where('cartCount', 3));
});

test('a signed-in customer adds to their one cart', function () {
    $user = User::factory()->create();
    perfume(['slug' => 'oud'], [50 => [50_000, 5]]);

    $this->actingAs($user)->post('/en/cart/items', ['variant' => sizeVariant('oud', 50)->id, 'qty' => 1])->assertSessionHasNoErrors();
    $this->actingAs($user)->post('/en/cart/items', ['variant' => sizeVariant('oud', 50)->id, 'qty' => 1]);

    expect(Cart::query()->where('user_id', $user->id)->count())->toBe(1)
        ->and(CartItem::query()->sole()->qty)->toBe(2);
});

test('refused: inactive size, draft product, inactive brand, sold-out size', function (string $case) {
    $product = perfume(['slug' => 'oud'], [50 => [50_000, 5], 100 => [90_000, 0]]);
    $variant = sizeVariant('oud', 50);

    match ($case) {
        'inactive size' => $variant->forceFill(['is_active' => false])->save(),
        'draft product' => $product->forceFill(['is_active' => false])->save(),
        'inactive brand' => Brand::query()->whereKey($product->brand_id)->update(['is_active' => false]),
        'sold out' => $variant = sizeVariant('oud', 100),
    };

    $this->post('/en/cart/items', ['variant' => $variant->id, 'qty' => 1])->assertSessionHasErrors('cart');
    expect(CartItem::query()->count())->toBe(0);
})->with(['inactive size', 'draft product', 'inactive brand', 'sold out']);

test('a line never exceeds the stock or the owner\'s per-line cap', function () {
    $commerce = app(CommerceSettings::class);
    $commerce->max_qty_per_line = 3;
    $commerce->save();
    perfume(['slug' => 'oud'], [50 => [50_000, 10], 100 => [90_000, 2]]);

    $this->post('/en/cart/items', ['variant' => sizeVariant('oud', 50)->id, 'qty' => 4])
        ->assertSessionHasErrors(['cart' => 'You can add up to 3 more of this size.']);
    $this->post('/en/cart/items', ['variant' => sizeVariant('oud', 50)->id, 'qty' => 3])->assertSessionHasNoErrors();
    $this->post('/en/cart/items', ['variant' => sizeVariant('oud', 50)->id, 'qty' => 1])
        ->assertSessionHasErrors(['cart' => 'Your cart already holds the most of this size we can sell.']);
    $this->post('/en/cart/items', ['variant' => sizeVariant('oud', 100)->id, 'qty' => 3])
        ->assertSessionHasErrors(['cart' => 'You can add up to 2 more of this size.']);

    expect(CartItem::query()->sum('qty'))->toBe(3);
});

test('prices from the client are ignored and quantities validated', function () {
    perfume(['slug' => 'oud'], [50 => [50_000, 5]]);
    $variant = sizeVariant('oud', 50);

    $this->post('/en/cart/items', ['variant' => $variant->id, 'qty' => 1, 'price' => 1, 'unit_price' => 1, 'total' => 1])
        ->assertSessionHasNoErrors();
    expect(CartItem::query()->sole()->getAttributes())->not->toHaveKeys(['price', 'unit_price', 'total']);

    $this->post('/en/cart/items', ['variant' => $variant->id, 'qty' => 0])->assertSessionHasErrors('qty');
    $this->post('/en/cart/items', ['variant' => $variant->id, 'qty' => 'lots'])->assertSessionHasErrors('qty');
    $this->post('/en/cart/items', ['variant' => 'x', 'qty' => 1])->assertSessionHasErrors('variant');
    $this->post('/en/cart/items', ['variant' => 999999, 'qty' => 1])->assertSessionHasErrors('cart');
});

test('a forged cart token in the session never reaches someone else\'s cart', function () {
    perfume(['slug' => 'oud'], [50 => [50_000, 5]]);
    $user = User::factory()->create();
    $theirs = Cart::unguarded(fn () => Cart::query()->create(['user_id' => $user->id]));

    $this->withSession([CurrentCart::SESSION_KEY => 'not-a-uuid'])
        ->post('/en/cart/items', ['variant' => sizeVariant('oud', 50)->id, 'qty' => 1])->assertSessionHasNoErrors();

    expect(CartItem::query()->where('cart_id', $theirs->id)->count())->toBe(0);
});

test('the add limit is per shopper, not per IP: a customer behind the same carrier IP is not blocked', function () {
    perfume(['slug' => 'oud'], [50 => [50_000, 5]]);
    $variant = sizeVariant('oud', 50)->id;
    $busy = User::factory()->create();

    foreach (range(1, 30) as $i) {
        $this->actingAs($busy)->post('/en/cart/items', ['variant' => $variant, 'qty' => 99]);
    }
    $this->actingAs($busy)->post('/en/cart/items', ['variant' => $variant, 'qty' => 1])->assertTooManyRequests();

    // another customer, same IP
    $this->actingAs(User::factory()->create())->post('/en/cart/items', ['variant' => $variant, 'qty' => 1])
        ->assertSessionHasNoErrors();
});
