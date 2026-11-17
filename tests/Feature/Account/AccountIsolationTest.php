<?php

use App\Domain\Storefront\CurrentCart;
use App\Enums\OrderStatus;
use App\Models\Address;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\User;
use App\Models\WishlistItem;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

/*
 * IDOR (P06): every account URL that carries an id or number is resolved among the signed-in
 * customer's own records only. Someone else's record answers 404 and stays untouched.
 */

beforeEach(function () {
    $this->me = User::factory()->create();
    $this->other = User::factory()->create();
});

test('another customer\'s address cannot be read, changed, made default or deleted', function () {
    $theirs = Address::factory()->for($this->other)->create(['is_default' => true, 'area' => 'الكرادة']);
    Address::factory()->for($this->me)->create(['is_default' => true]);
    $id = $theirs->id;

    $this->actingAs($this->me);
    $this->get("/ar/account/addresses/{$id}/edit")->assertNotFound();
    $this->put("/ar/account/addresses/{$id}", ['recipient_name' => 'x', 'phone' => '07701234567', 'governorate_id' => $theirs->governorate_id, 'area' => 'hacked', 'address_line' => 'x'])->assertNotFound();
    $this->post("/ar/account/addresses/{$id}/default")->assertNotFound();
    $this->delete("/ar/account/addresses/{$id}")->assertNotFound();

    expect($theirs->fresh())->not->toBeNull()
        ->and($theirs->fresh()->area)->toBe('الكرادة')
        ->and($theirs->fresh()->is_default)->toBeTrue();

    $this->get('/ar/account/addresses')->assertInertia(fn (Assert $page) => $page
        ->has('addresses', 1)
        ->where('addresses.0.id', fn ($value) => $value !== $id));
});

test('the user id in a submitted address is ignored', function () {
    $address = Address::factory()->for($this->me)->create();

    $this->actingAs($this->me)->put("/ar/account/addresses/{$address->id}", [
        'user_id' => $this->other->id,
        'recipient_name' => 'زينب',
        'phone' => '07701234567',
        'governorate_id' => $address->governorate_id,
        'area' => 'الحلة',
        'address_line' => 'شارع ٤٠',
    ])->assertRedirect();

    expect($address->fresh()->user_id)->toBe($this->me->id)
        ->and(Address::query()->where('user_id', $this->other->id)->count())->toBe(0);
});

test('another customer\'s order cannot be read or cancelled by its number', function () {
    $order = Order::factory()->for($this->other)->create();

    $this->actingAs($this->me);
    $this->get("/ar/account/orders/{$order->number}")->assertNotFound();
    $this->post("/ar/account/orders/{$order->number}/cancel")->assertNotFound();

    expect($order->fresh()->status)->toBe(OrderStatus::New);
    $this->get('/ar/account/orders')->assertInertia(fn (Assert $page) => $page->has('orders', 0));
});

test('the wishlist page and the shared hearts show only the customer\'s own items', function () {
    $mine = perfume(['slug' => 'mine']);
    $theirs = perfume(['slug' => 'theirs']);
    foreach ([[$this->me, $mine], [$this->other, $theirs]] as [$user, $product]) {
        $item = new WishlistItem(['product_id' => $product->id]);
        $item->user_id = $user->id;
        $item->save();
    }

    $this->actingAs($this->me)->get('/ar/wishlist')->assertInertia(fn (Assert $page) => $page
        ->has('products', 1)
        ->where('products.0.slug', 'mine')
        ->where('wishlist', [$mine->id]));

    // toggling a product touches only my own row
    $this->actingAs($this->me)->post('/ar/wishlist/theirs');
    expect(WishlistItem::query()->where('user_id', $this->other->id)->pluck('product_id')->all())->toBe([$theirs->id])
        ->and(WishlistItem::query()->where('user_id', $this->me->id)->pluck('product_id')->sort()->values()->all())->toBe([$mine->id, $theirs->id]);
});

test('a customer\'s cart is never another customer\'s, and a guest cart token is never taken from input', function () {
    $product = perfume(['slug' => 'oud'], [50 => [50_000, 5]]);
    $variant = $product->variants()->sole();
    $theirCart = Cart::unguarded(fn () => Cart::query()->create(['user_id' => $this->other->id]));

    $this->actingAs($this->me)->post('/ar/cart/items', ['variant' => $variant->id, 'qty' => 1, 'cart_id' => $theirCart->id, 'cart' => $theirCart->id]);

    expect(CartItem::query()->where('cart_id', $theirCart->id)->count())->toBe(0)
        ->and(Cart::query()->where('user_id', $this->me->id)->sole()->items()->count())->toBe(1);
});

test('signing in merges only the guest cart of this session', function () {
    $product = perfume(['slug' => 'oud'], [50 => [50_000, 5]]);
    $variant = $product->variants()->sole();
    // a stranger's guest cart, whose token we know
    $stranger = Cart::unguarded(fn () => Cart::query()->create(['session_token' => (string) Str::uuid()]));
    (new CartItem)->forceFill(['cart_id' => $stranger->id, 'variant_id' => $variant->id, 'qty' => 2])->save();

    $this->withSession([CurrentCart::SESSION_KEY => 'not-a-uuid'])
        ->post('/ar/login', ['email' => $this->me->email, 'password' => 'password', 'cart_token' => $stranger->session_token]);

    $this->assertAuthenticatedAs($this->me, 'web');
    expect($stranger->fresh())->not->toBeNull()
        ->and(Cart::query()->where('user_id', $this->me->id)->exists())->toBeFalse();
});
