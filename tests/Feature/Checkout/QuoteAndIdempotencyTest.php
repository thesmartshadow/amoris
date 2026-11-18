<?php

use App\Models\CartItem;
use App\Models\Governorate;
use App\Models\Order;
use App\Models\User;

/*
 * The customer pays what they saw (Ali, §12.1) and one checkout = one order (DOMAIN §4).
 */

beforeEach(function () {
    $this->governorate = Governorate::factory()->create(['delivery_fee' => 5_000]);
    $this->user = User::factory()->create();
    $this->actingAs($this->user);
});

function quoteChange(): array
{
    return session('inertia.flash_data')['quoteChanged'] ?? [];
}

test('a price changed after the page was shown: no order, the change is listed, one tap confirms with the same key', function () {
    $variant = onSale(50_000, 5);
    cartWith($this->user, [[$variant, 2]]);
    $page = checkoutPage();
    $variant->forceFill(['price' => 55_000])->save();

    $this->post('/ar/checkout', checkoutPayload($page, governorate: $this->governorate))
        ->assertStatus(302)
        ->assertSessionHasErrors('quote');

    expect(Order::query()->count())->toBe(0)
        ->and(CartItem::query()->sole()->qty)->toBe(2)
        ->and(quoteChange())->toMatchArray([
            'totalFrom' => 105_000,
            'totalTo' => 115_000,
            'feeFrom' => 5_000,
            'feeTo' => 5_000,
        ])
        ->and(quoteChange()['lines'])->toBe([
            ['variant' => $variant->id, 'name' => $variant->product->getTranslation('name', 'ar'), 'size' => 50, 'qtyFrom' => 2, 'qtyTo' => 2, 'priceFrom' => 50_000, 'priceTo' => 55_000],
        ]);

    // the page re-renders with the new quote; the same idempotency key places the order
    $again = checkoutPage();
    expect($again['idempotencyKey'])->toBe($page['idempotencyKey']);
    $this->post('/ar/checkout', checkoutPayload($again, governorate: $this->governorate))->assertSessionHasNoErrors();

    expect(Order::query()->sole())->subtotal->toBe(110_000)->total->toBe(115_000)
        ->idempotency_key->toBe($page['idempotencyKey']);
});

test('a delivery fee changed after the page was shown is refused the same way', function () {
    cartWith($this->user, [[onSale(50_000, 5), 1]]);
    $page = checkoutPage();
    $this->governorate->forceFill(['delivery_fee' => 7_000])->save();

    $this->post('/ar/checkout', checkoutPayload($page, governorate: $this->governorate))->assertSessionHasErrors('quote');

    expect(Order::query()->count())->toBe(0)
        ->and(quoteChange())->toMatchArray(['feeFrom' => 5_000, 'feeTo' => 7_000, 'totalFrom' => 55_000, 'totalTo' => 57_000]);
});

test('the cart changed in another tab after the page was shown is refused', function () {
    $variant = onSale(50_000, 5);
    cartWith($this->user, [[$variant, 1]]);
    $page = checkoutPage();
    CartItem::query()->update(['qty' => 3]);

    $this->post('/ar/checkout', checkoutPayload($page, governorate: $this->governorate))->assertSessionHasErrors('quote');
    expect(Order::query()->count())->toBe(0)
        ->and(quoteChange()['lines'][0])->toMatchArray(['qtyFrom' => 1, 'qtyTo' => 3]);
});

test('a forged or foreign quote is refused without placing anything', function (Closure $forge) {
    cartWith($this->user, [[onSale(50_000, 5), 1]]);
    $page = checkoutPage();
    $payload = checkoutPayload($page, governorate: $this->governorate);
    $payload['quote'] = $forge($payload['quote']);

    $this->post('/ar/checkout', $payload)->assertSessionHasErrors('quote');
    expect(Order::query()->count())->toBe(0);
})->with([
    'tampered body' => [fn (string $quote) => base64_encode('{"lines":[],"fee":0,"total":1}').'.'.explode('.', $quote)[1]],
    'bad signature' => [fn (string $quote) => explode('.', $quote)[0].'.'.str_repeat('0', 64)],
    'missing' => [fn () => ''],
]);

test('a quote for another governorate does not fit the chosen address', function () {
    $other = Governorate::factory()->create(['delivery_fee' => 9_000]);
    cartWith($this->user, [[onSale(50_000, 5), 1]]);
    $page = checkoutPage();
    $foreign = collect($page['governorates'])->firstWhere('id', $other->id)['quote'];

    $this->post('/ar/checkout', checkoutPayload($page, ['quote' => $foreign], $this->governorate))->assertSessionHasErrors('quote');
    expect(Order::query()->count())->toBe(0);
});

test('the same idempotency key twice gives one order and the same success page', function () {
    cartWith($this->user, [[onSale(50_000, 5), 1]]);
    $page = checkoutPage();
    $payload = checkoutPayload($page, governorate: $this->governorate);

    $first = $this->post('/ar/checkout', $payload);
    $order = Order::query()->sole();
    // e.g. the back button resubmits the old form after the cart was emptied
    $second = $this->post('/ar/checkout', $payload);

    $first->assertRedirect("/ar/checkout/done/{$order->number}");
    $second->assertRedirect("/ar/checkout/done/{$order->number}");
    expect(Order::query()->count())->toBe(1);
});

test('after success the checkout page issues a new key and an empty cart goes back to the cart', function () {
    cartWith($this->user, [[onSale(50_000, 5), 1]]);
    $page = checkoutPage();
    $this->post('/ar/checkout', checkoutPayload($page, governorate: $this->governorate));

    $this->get('/ar/checkout')->assertRedirect('/ar/cart');
    cartWith($this->user, [[onSale(40_000, 5, 30), 1]]);
    expect(checkoutPage()['idempotencyKey'])->not->toBe($page['idempotencyKey']);
});

test('another customer replaying a key gets a generic refusal and learns nothing', function () {
    cartWith($this->user, [[onSale(50_000, 5), 1]]);
    $page = checkoutPage();
    $this->post('/ar/checkout', checkoutPayload($page, governorate: $this->governorate));
    $order = Order::query()->sole();

    $intruder = User::factory()->create();
    cartWith($intruder, [[onSale(40_000, 5, 30), 1]]);
    $this->actingAs($intruder);
    $theirs = checkoutPage();

    $response = $this->post('/ar/checkout', checkoutPayload($theirs, ['idempotency_key' => $page['idempotencyKey']], $this->governorate))
        ->assertSessionHasErrors('checkout');

    expect($response->headers->get('Location'))->not->toContain($order->number)
        ->and(Order::query()->count())->toBe(1)
        ->and(Order::query()->sole()->user_id)->toBe($this->user->id);
});

test('order placement is rate limited per customer, with the message on the form', function () {
    cartWith($this->user, [[onSale(50_000, 5), 1]]);
    foreach (range(1, 5) as $i) {
        $this->post('/ar/checkout', ['idempotency_key' => 'not-a-uuid']);
    }

    $this->withHeaders(['X-Inertia' => 'true'])->from('/ar/checkout')
        ->post('/ar/checkout', ['idempotency_key' => 'not-a-uuid'])
        ->assertRedirect('/ar/checkout')
        ->assertSessionHasErrors('checkout');
});

test('a replayed key says the order was already placed; what was added since stays in the cart', function () {
    cartWith($this->user, [[onSale(50_000, 5), 1]]);
    $page = checkoutPage();
    $payload = checkoutPayload($page, governorate: $this->governorate);
    $this->post('/ar/checkout', $payload);
    $order = Order::query()->sole();

    $later = onSale(40_000, 5, 30);
    cartWith($this->user, [[$later, 1]]);
    $this->post('/ar/checkout', $payload)->assertRedirect("/ar/checkout/done/{$order->number}")
        ->assertSessionHas('status', __('store.checkout.already_placed'));

    expect(Order::query()->count())->toBe(1)
        ->and(CartItem::query()->sole()->variant_id)->toBe($later->id);
});
