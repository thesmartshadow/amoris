<?php

use App\Models\Cart;
use App\Models\CartItem;
use App\Models\User;
use Illuminate\Console\Scheduling\Schedule;

function pruneCarts(): void
{
    test()->artisan('model:prune', ['--model' => [Cart::class]])->assertSuccessful();
}

it('prunes guest carts untouched for 30 days with their items', function () {
    $stale = Cart::factory()->create();
    CartItem::factory()->for($stale)->create();
    $stale->forceFill(['updated_at' => now()->subDays(31)])->saveQuietly();
    $recent = Cart::factory()->create(['updated_at' => now()->subDays(29)]);

    pruneCarts();

    expect(Cart::query()->pluck('id')->all())->toBe([$recent->id])
        ->and(CartItem::query()->count())->toBe(0);
});

it('prunes empty user carts after the grace day', function () {
    $empty = Cart::factory()->forUser()->create(['updated_at' => now()->subDays(2)]);
    $justCreated = Cart::factory()->forUser()->create();

    pruneCarts();

    expect(Cart::query()->pluck('id')->all())->toBe([$justCreated->id]);
});

it('keeps user carts that still hold items however old', function () {
    $cart = Cart::factory()->forUser(User::factory()->create())->create();
    CartItem::factory()->for($cart)->create();
    $cart->forceFill(['updated_at' => now()->subYear()])->saveQuietly();

    pruneCarts();

    expect(Cart::query()->whereKey($cart->id)->exists())->toBeTrue();
});

it('keeps a guest cart alive while its items change', function () {
    $cart = Cart::factory()->create(['updated_at' => now()->subDays(40)]);
    CartItem::factory()->for($cart)->create();

    pruneCarts();

    expect(Cart::query()->whereKey($cart->id)->exists())->toBeTrue();
});

it('is scheduled daily', function () {
    $event = collect(app(Schedule::class)->events())->first(fn ($event) => str_contains((string) $event->command, 'model:prune') && str_contains((string) $event->command, 'Cart'));

    expect($event)->not->toBeNull()
        ->and($event->expression)->toBe('0 0 * * *');
});
