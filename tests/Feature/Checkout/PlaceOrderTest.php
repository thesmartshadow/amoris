<?php

use App\Enums\OrderStatus;
use App\Enums\StockDeductionMode;
use App\Enums\StockMovementReason;
use App\Models\Address;
use App\Models\Brand;
use App\Models\CartItem;
use App\Models\Governorate;
use App\Models\Order;
use App\Models\StockMovement;
use App\Models\User;
use App\Settings\AccountSettings;
use App\Settings\CommerceSettings;
use Inertia\Testing\AssertableInertia as Assert;

/*
 * P07 PlaceOrder through the checkout form (DOMAIN §3–§4, design docs/design/P07-ORDER-DESIGN.md).
 */

beforeEach(function () {
    $this->governorate = Governorate::factory()->create(['delivery_fee' => 5_000]);
    $this->user = User::factory()->create(['name' => 'زينب علي', 'email' => 'zainab@example.com']);
    $this->actingAs($this->user);
});

test('an order is placed from the cart, priced on the server, snapshotted, and the cart is emptied', function () {
    $a = onSale(50_000, 5, 50);
    $b = onSale(90_000, 4, 100);
    cartWith($this->user, [[$a, 2], [$b, 1]]);

    $response = submitCheckout(['customer_note' => 'اتصلوا قبل الوصول'], $this->governorate);

    $order = Order::query()->sole();
    $response->assertRedirect("/ar/checkout/done/{$order->number}");
    expect($order)
        ->user_id->toBe($this->user->id)
        ->customer_name->toBe('زينب علي')
        ->customer_email->toBe('zainab@example.com')
        ->subtotal->toBe(190_000)
        ->delivery_fee->toBe(5_000)
        ->total->toBe(195_000)
        ->discount_total->toBe(0)
        ->status->toBe(OrderStatus::New)
        ->locale->toBe('ar')
        ->shipping_phone->toBe('07701234567')
        ->shipping_governorate_id->toBe($this->governorate->id)
        ->shipping_governorate_name->toBe($this->governorate->getTranslations('name'))
        ->customer_note->toBe('اتصلوا قبل الوصول')
        ->and($order->items()->orderBy('unit_price')->get(['variant_id', 'qty', 'unit_price', 'line_total'])->toArray())->toBe([
            ['variant_id' => $a->id, 'qty' => 2, 'unit_price' => 50_000, 'line_total' => 100_000],
            ['variant_id' => $b->id, 'qty' => 1, 'unit_price' => 90_000, 'line_total' => 90_000],
        ])
        ->and($order->statusHistory()->sole())
        ->from_status->toBeNull()
        ->to_status->toBe(OrderStatus::New)
        ->user_id->toBe($this->user->id)
        ->and(CartItem::query()->count())->toBe(0)
        ->and($order->number)->toMatch('/^AM-\d{4}-\d{6}$/');
});

test('on_place: stock is deducted once at placement, through the ledger', function () {
    setSettings(CommerceSettings::class, ['stock_deduction' => StockDeductionMode::OnPlace]);
    $variant = onSale(50_000, 5);
    cartWith($this->user, [[$variant, 2]]);

    submitCheckout(governorate: $this->governorate);

    $order = Order::query()->sole();
    expect($variant->fresh()->stock)->toBe(3)
        ->and($order->stock_deducted_at)->not->toBeNull()
        ->and($order->rules_snapshot->stockDeduction)->toBe(StockDeductionMode::OnPlace)
        ->and(StockMovement::query()->where('order_id', $order->id)->sole())
        ->reason->toBe(StockMovementReason::OrderPlaced)
        ->delta->toBe(-2);
});

test('on_confirm: placement checks availability but deducts nothing', function () {
    setSettings(CommerceSettings::class, ['stock_deduction' => StockDeductionMode::OnConfirm]);
    $variant = onSale(50_000, 2);
    cartWith($this->user, [[$variant, 2]]);

    submitCheckout(governorate: $this->governorate)->assertSessionHasNoErrors();

    $order = Order::query()->sole();
    expect($variant->fresh()->stock)->toBe(2)
        ->and($order->stock_deducted_at)->toBeNull()
        ->and(StockMovement::query()->where('order_id', $order->id)->count())->toBe(0);
});

test('prices, totals, fees and ownership in the request are ignored', function () {
    $variant = onSale(50_000, 5);
    $other = User::factory()->create();
    cartWith($this->user, [[$variant, 1]]);

    submitCheckout([
        'unit_price' => 1, 'price' => 1, 'subtotal' => 1, 'total' => 1, 'delivery_fee' => 0,
        'discount_total' => 49_999, 'user_id' => $other->id, 'status' => 'completed', 'payment_status' => 'paid',
        'lines' => [['variant' => $variant->id, 'qty' => 1, 'unit_price' => 1]],
    ], $this->governorate)->assertSessionHasNoErrors();

    expect(Order::query()->sole())
        ->user_id->toBe($this->user->id)
        ->subtotal->toBe(50_000)
        ->delivery_fee->toBe(5_000)
        ->total->toBe(55_000)
        ->discount_total->toBe(0)
        ->status->toBe(OrderStatus::New)
        ->payment_status->value->toBe('unpaid');
});

test('an unavailable line blocks the order: nothing is written and each line says why', function (Closure $breakIt, string $message) {
    $ok = onSale(40_000, 5, 30);
    $bad = onSale(50_000, 5, 50);
    cartWith($this->user, [[$ok, 1], [$bad, 2]]);
    $page = checkoutPage();
    $breakIt($bad);

    $this->post('/ar/checkout', checkoutPayload($page, governorate: $this->governorate))
        ->assertSessionHasErrors(['lines', "lines.{$bad->id}"])
        ->assertSessionDoesntHaveErrors(["lines.{$ok->id}"]);

    expect(session('errors')->first("lines.{$bad->id}"))->toBe($message)
        ->and(Order::query()->count())->toBe(0)
        ->and($ok->fresh()->stock)->toBe(5)
        ->and(StockMovement::query()->whereNotNull('order_id')->count())->toBe(0)
        ->and(CartItem::query()->count())->toBe(2);
})->with([
    'inactive size' => [fn ($v) => $v->forceFill(['is_active' => false])->save(), 'لم يعد هذا الحجم متوفراً. احذفه للمتابعة.'],
    'inactive product' => [fn ($v) => $v->product->forceFill(['is_active' => false])->save(), 'لم يعد هذا الحجم متوفراً. احذفه للمتابعة.'],
    'inactive brand' => [fn ($v) => Brand::query()->whereKey($v->product->brand_id)->update(['is_active' => false]), 'لم يعد هذا الحجم متوفراً. احذفه للمتابعة.'],
    'sold out' => [fn ($v) => $v->forceFill(['stock' => 0])->saveQuietly(), 'نفد هذا الحجم.'],
    'insufficient stock' => [fn ($v) => $v->forceFill(['stock' => 1])->saveQuietly(), 'المتوفر الآن 1 فقط.'],
    'over the per-line limit' => [fn ($v) => setSettings(CommerceSettings::class, ['max_qty_per_line' => 1]), 'الحد الأقصى 1 لكل حجم.'],
]);

test('an empty cart cannot be ordered and the checkout page sends the customer to the cart', function () {
    $this->get('/ar/checkout')->assertRedirect('/ar/cart');

    $this->post('/ar/checkout', ['idempotency_key' => (string) Str::uuid(), 'quote' => 'x'])->assertSessionHasErrors('cart');
    expect(Order::query()->count())->toBe(0);
});

test('a saved address is used only when it is the customer\'s own', function () {
    $variant = onSale();
    cartWith($this->user, [[$variant, 1]]);
    $mine = Address::factory()->for($this->user)->create(['governorate_id' => $this->governorate->id, 'phone' => '07801112233']);
    $theirs = Address::factory()->for(User::factory()->create())->create(['governorate_id' => $this->governorate->id]);
    $page = checkoutPage();
    $quote = collect($page['governorates'])->firstWhere('id', $this->governorate->id)['quote'];

    $this->post('/ar/checkout', ['idempotency_key' => $page['idempotencyKey'], 'address_id' => $theirs->id, 'quote' => $quote])
        ->assertSessionHasErrors('address_id');
    expect(Order::query()->count())->toBe(0);

    $this->post('/ar/checkout', ['idempotency_key' => $page['idempotencyKey'], 'address_id' => $mine->id, 'quote' => $quote])
        ->assertSessionHasNoErrors();
    expect(Order::query()->sole())->shipping_phone->toBe('07801112233')->shipping_area->toBe($mine->area);
});

test('a new address can be saved with the order; at the address-book limit it is used for this order only', function () {
    $variant = onSale(50_000, 10);
    cartWith($this->user, [[$variant, 1]]);
    submitCheckout(['save_address' => true], $this->governorate)->assertSessionHasNoErrors();
    expect(Address::query()->where('user_id', $this->user->id)->count())->toBe(1);

    Address::factory()->count(19)->for($this->user)->create(['is_default' => false]);
    cartWith($this->user, [[$variant, 1]]);
    $page = checkoutPage();
    expect($page['addressBookFull'])->toBeTrue();
    $this->post('/ar/checkout', checkoutPayload($page, ['save_address' => true], $this->governorate))->assertSessionHasNoErrors();

    expect(Order::query()->count())->toBe(2)
        ->and(Address::query()->where('user_id', $this->user->id)->count())->toBe(20);
});

test('an order keeps its snapshot when the customer, product or governorate change later', function () {
    $variant = onSale(50_000, 5);
    cartWith($this->user, [[$variant, 1]]);
    submitCheckout(governorate: $this->governorate);
    $order = Order::query()->sole();

    $this->user->forceFill(['name' => 'اسم جديد', 'email' => 'new@example.com'])->save();
    $variant->forceFill(['price' => 99_000])->save();
    $variant->product->setTranslation('name', 'ar', 'اسم آخر')->save();
    $this->governorate->forceFill(['delivery_fee' => 9_000, 'name' => ['ar' => 'تغيّر', 'en' => 'Changed']])->save();

    $order->refresh();
    expect($order)
        ->customer_name->toBe('زينب علي')
        ->customer_email->toBe('zainab@example.com')
        ->total->toBe(55_000)
        ->and($order->shipping_governorate_name['ar'])->not->toBe('تغيّر')
        ->and($order->items()->sole()->unit_price)->toBe(50_000)
        ->and($order->items()->sole()->product_name_snapshot['ar'])->not->toBe('اسم آخر');
});

test('the success page shows the order; another customer gets 404', function () {
    cartWith($this->user, [[onSale(), 1]]);
    submitCheckout(governorate: $this->governorate);
    $order = Order::query()->sole();

    $this->get("/ar/checkout/done/{$order->number}")->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('store/checkout/done')
        ->where('order.number', $order->number)
        ->where('order.total', 55_000)
        ->where('order.deliveryFee', 5_000));

    $this->actingAs(User::factory()->create())->get("/ar/checkout/done/{$order->number}")->assertNotFound();
});

test('checkout needs a signed-in customer, and a verified email when the owner asks for it', function () {
    cartWith($this->user, [[onSale(), 1]]);
    $this->post('/ar/logout');
    $this->get('/ar/checkout')->assertRedirect('/ar/login');
    $this->post('/ar/checkout', [])->assertRedirect('/ar/login');

    $unverified = User::factory()->unverified()->create();
    cartWith($unverified, [[onSale(), 1]]);
    $this->actingAs($unverified);
    setSettings(AccountSettings::class, ['require_verified_email' => false]);
    $page = checkoutPage();

    setSettings(AccountSettings::class, ['require_verified_email' => true]);
    $this->get('/ar/checkout')->assertRedirect('/ar/email/verify');
    $this->post('/ar/checkout', checkoutPayload($page))->assertSessionHasErrors('checkout');
    expect(Order::query()->count())->toBe(0);
});
