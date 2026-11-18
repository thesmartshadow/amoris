<?php

use App\Domain\Storefront\CurrentCart;
use App\Models\CartItem;
use App\Models\User;
use App\Settings\CommerceSettings;
use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia as Assert;

/*
 * Cart page + drawer (P07): quantities, removal, server totals and warnings since a line was added.
 */

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->actingAs($this->user);
});

test('the cart page lists the lines with server prices and totals', function () {
    $a = onSale(50_000, 5, 50);
    $b = onSale(90_000, 5, 100);
    cartWith($this->user, [[$a, 2], [$b, 1]]);

    $this->get('/ar/cart')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('store/cart')
        ->has('cart.lines', 2)
        ->where('cart.subtotal', 190_000)
        ->where('cart.count', 3)
        ->where('cart.blocked', false));
});

test('a line quantity changes within min(stock, the per-line limit) and can be removed', function () {
    setSettings(CommerceSettings::class, ['max_qty_per_line' => 4]);
    $variant = onSale(50_000, 3);
    cartWith($this->user, [[$variant, 1]]);

    $this->patch("/ar/cart/items/{$variant->id}", ['qty' => 3])->assertSessionHasNoErrors();
    expect(CartItem::query()->sole()->qty)->toBe(3);

    $this->patch("/ar/cart/items/{$variant->id}", ['qty' => 4])->assertSessionHasErrors('cart');
    $this->patch("/ar/cart/items/{$variant->id}", ['qty' => 0])->assertSessionHasErrors('qty');
    expect(CartItem::query()->sole()->qty)->toBe(3);

    $this->delete("/ar/cart/items/{$variant->id}")->assertSessionHasNoErrors();
    expect(CartItem::query()->count())->toBe(0);
});

test('only lines of the visitor\'s own cart can be changed', function () {
    $variant = onSale(50_000, 5);
    $other = User::factory()->create();
    cartWith($other, [[$variant, 1]]);

    $this->patch("/ar/cart/items/{$variant->id}", ['qty' => 3])->assertNotFound();
    $this->delete("/ar/cart/items/{$variant->id}")->assertNotFound();
    expect(CartItem::query()->sole()->qty)->toBe(1);
});

test('a guest changes their own session cart', function () {
    $this->post('/ar/logout');
    $variant = onSale(50_000, 5);
    $this->post('/ar/cart/items', ['variant' => $variant->id, 'qty' => 1]);

    $this->patch("/ar/cart/items/{$variant->id}", ['qty' => 2])->assertSessionHasNoErrors();
    expect(CartItem::query()->sole()->qty)->toBe(2);
});

test('lines warn when the price or the stock changed since they were added; acknowledging clears the price note', function () {
    $pricey = onSale(50_000, 5, 50);
    $scarce = onSale(40_000, 5, 30);
    cartWith($this->user, [[$pricey, 1], [$scarce, 3]]);
    $pricey->forceFill(['price' => 55_000])->save();
    $scarce->forceFill(['stock' => 2])->saveQuietly();

    $this->get('/ar/cart')->assertInertia(fn (Assert $page) => $page
        ->where('cart.lines', fn ($lines) => collect($lines)->firstWhere('variant', $pricey->id)['problem'] === ['code' => 'price_changed', 'from' => 50_000, 'to' => 55_000]
            && collect($lines)->firstWhere('variant', $scarce->id)['problem'] === ['code' => 'insufficient', 'max' => 2])
        ->where('cart.blocked', true));

    $this->post('/ar/cart/acknowledge')->assertSessionHasNoErrors();
    $this->get('/ar/cart')->assertInertia(fn (Assert $page) => $page
        ->where('cart.lines', fn ($lines) => collect($lines)->firstWhere('variant', $pricey->id)['problem'] === null));
});

test('a price is remembered when a size is added, and kept through the sign-in merge', function () {
    $variant = onSale(50_000, 5);
    $this->post('/ar/logout');
    $this->post('/ar/cart/items', ['variant' => $variant->id, 'qty' => 1]);
    expect(CartItem::query()->sole()->price_seen)->toBe(50_000);

    $variant->forceFill(['price' => 45_000])->save();
    $this->post('/ar/login', ['email' => $this->user->email, 'password' => 'password']);

    expect(CartItem::query()->sole())->price_seen->toBe(50_000)
        ->cart->user_id->toBe($this->user->id);
});

test('a guest\'s parallel first adds share one session (the add route blocks on the session)', function () {
    $route = Route::getRoutes()->getByName('store.cart.add');

    expect($route->locksFor())->toBeGreaterThan(0)
        ->and($route->waitsFor())->toBeGreaterThan(0)
        ->and(CurrentCart::SESSION_KEY)->toBe('cart_token');
});
