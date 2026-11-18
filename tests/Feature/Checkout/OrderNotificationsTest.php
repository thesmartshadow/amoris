<?php

use App\Actions\Orders\PlaceOrder;
use App\Domain\Checkout\CheckoutQuotes;
use App\Models\Governorate;
use App\Models\Order;
use App\Models\User;
use App\Notifications\NewOrderEmail;
use App\Notifications\NewOrderForAdmin;
use App\Notifications\OrderConfirmationEmail;
use App\Settings\OrderSettings;
use Illuminate\Notifications\AnonymousNotifiable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\ValidationException;

/*
 * Notifications go out only after the order is committed (DOMAIN §4), never for a rollback.
 */

beforeEach(function () {
    Notification::fake();
    $this->owner = owner();
    $this->governorate = Governorate::factory()->create(['delivery_fee' => 5_000]);
    $this->user = User::factory()->create(['locale' => 'en']);
    setSettings(OrderSettings::class, ['notification_emails' => ['orders@example.com'], 'send_customer_email' => true]);
});

/** PlaceOrder called directly with the quote the page would show. */
function placeDirectly(User $user, Governorate $governorate, string $locale = 'ar'): Order
{
    app()->setLocale($locale);

    return app(PlaceOrder::class)($user, [
        'idempotency_key' => (string) Str::uuid(),
        'recipient_name' => 'زينب علي',
        'phone' => '07701234567',
        'governorate_id' => $governorate->id,
        'area' => 'الحلة',
        'address_line' => 'شارع ٤٠',
        'quote' => app(CheckoutQuotes::class)->for($user)[$governorate->id],
    ]);
}

test('a placed order notifies the store (bell + email) and the customer in the order\'s language', function () {
    cartWith($this->user, [[onSale(), 1]]);

    $order = placeDirectly($this->user, $this->governorate, 'en');

    Notification::assertSentTo($this->owner, NewOrderForAdmin::class, fn ($n) => $n->order->is($order));
    Notification::assertSentOnDemand(NewOrderEmail::class, fn ($n, $channels, AnonymousNotifiable $to) => $to->routes['mail'] === ['orders@example.com']);
    Notification::assertSentTo($this->user, OrderConfirmationEmail::class, fn ($n, $channels, $notifiable, $locale) => $n->order->is($order) && $locale === 'en');
});

test('an unproven email gets no order confirmation; the store is still notified', function () {
    $user = User::factory()->unverified()->create();
    cartWith($user, [[onSale(), 1]]);

    $order = placeDirectly($user, $this->governorate);

    Notification::assertSentTo($this->owner, NewOrderForAdmin::class, fn ($n) => $n->order->is($order));
    Notification::assertSentOnDemand(NewOrderEmail::class);
    Notification::assertNotSentTo($user, OrderConfirmationEmail::class);
});

test('the customer email follows orders.send_customer_email', function () {
    setSettings(OrderSettings::class, ['send_customer_email' => false]);
    cartWith($this->user, [[onSale(), 1]]);

    placeDirectly($this->user, $this->governorate);

    Notification::assertNotSentTo($this->user, OrderConfirmationEmail::class);
    Notification::assertSentTo($this->owner, NewOrderForAdmin::class);
});

test('nothing is sent when the surrounding transaction rolls back, and nothing is stored', function () {
    cartWith($this->user, [[onSale(), 1]]);

    try {
        DB::transaction(function () {
            placeDirectly($this->user, $this->governorate);
            throw new RuntimeException('the outer work failed after the order was written');
        });
    } catch (RuntimeException) {
    }

    expect(Order::query()->count())->toBe(0);
    Notification::assertNothingSent();
});

test('a refused checkout sends nothing', function () {
    $variant = onSale(50_000, 1);
    cartWith($this->user, [[$variant, 1]]);
    $variant->forceFill(['stock' => 0])->saveQuietly();

    expect(fn () => placeDirectly($this->user, $this->governorate))->toThrow(ValidationException::class);

    Notification::assertNothingSent();
});

test('the customer email holds what they need and no phone number', function () {
    cartWith($this->user, [[onSale(), 1]]);
    $order = placeDirectly($this->user, $this->governorate, 'en');
    app()->setLocale('en');

    $html = (string) (new OrderConfirmationEmail($order))->toMail($this->user)->render();

    expect($html)->toContain($order->number)
        ->toContain('55,000')
        ->not->toContain('07701234567');
});
