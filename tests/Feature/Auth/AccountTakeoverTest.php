<?php

use App\Models\Address;
use App\Models\Order;
use App\Models\User;
use App\Models\WishlistItem;
use App\Notifications\ResetCustomerPassword;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Notification;

/*
 * Pre-account-takeover (Ali, §12.4, F1, F6): someone who registered a victim's email before them
 * cannot keep a foothold. The defense is the reset: through the emailed link it ends every session
 * and remember-me token, proves the email, and clears the cart and addresses saved while the email
 * was unproven. The 30-day prune only removes accounts nobody ever used (verification is
 * optional, so a used account stays even unverified).
 */

function resetThroughEmail(User $user, string $password): void
{
    Notification::fake();
    test()->post('/ar/forgot-password', ['email' => $user->email]);
    $token = null;
    Notification::assertSentTo($user, ResetCustomerPassword::class, function (ResetCustomerPassword $n) use (&$token) {
        $token = $n->token;

        return true;
    });
    test()->post('/ar/reset-password', ['token' => $token, 'email' => $user->email, 'password' => $password])
        ->assertSessionHasNoErrors();
}

test('a password reset signs out every session and invalidates remember-me tokens', function () {
    $user = User::factory()->unverified()->create(['remember_token' => 'attacker-remember-token']);

    // the squatter's session
    $this->post('/ar/login', ['email' => $user->email, 'password' => 'password', 'remember' => true]);
    $this->get('/ar/account')->assertOk();
    $squatter = session()->all();

    // the real owner resets from another browser
    $this->app['auth']->forgetGuards();
    $this->flushSession();
    resetThroughEmail($user, 'owner-new-password');

    expect($user->fresh()->remember_token)->not->toBe('attacker-remember-token');

    $this->app['auth']->forgetGuards();
    $this->withSession($squatter)->get('/ar/account')->assertRedirect('/ar/login');
    $this->assertGuest('web');
});

test('a reset through the emailed link proves the email', function () {
    $user = User::factory()->unverified()->create();

    resetThroughEmail($user, 'owner-new-password');

    expect($user->fresh()->email_verified_at)->not->toBeNull();
});

test('a reset of an unproven email clears the cart and saved addresses; a proven one keeps them', function () {
    $squatted = User::factory()->unverified()->create();
    Address::factory()->for($squatted)->count(2)->create();
    cartWith($squatted, [[onSale(), 1]]);
    WishlistItem::factory()->for($squatted)->create();

    $owner = User::factory()->create();
    Address::factory()->for($owner)->create();
    cartWith($owner, [[onSale(), 1]]);

    resetThroughEmail($squatted, 'owner-new-password');
    resetThroughEmail($owner, 'owner-new-password');

    expect($squatted->addresses()->count())->toBe(0)
        ->and($squatted->cart()->exists())->toBeFalse()
        ->and($squatted->wishlistItems()->count())->toBe(1)
        ->and($owner->addresses()->count())->toBe(1)
        ->and($owner->cart()->first()?->items()->count())->toBe(1);
});

test('signing in records the first sign-in once', function () {
    $user = User::factory()->unverified()->create();

    $this->post('/ar/login', ['email' => $user->email, 'password' => 'password']);
    $first = $user->fresh()->first_signed_in_at;
    $this->travel(2)->days();
    $this->app['auth']->forgetGuards();
    $this->flushSession();
    $this->post('/ar/login', ['email' => $user->email, 'password' => 'password']);

    expect($first)->not->toBeNull()
        ->and($user->fresh()->first_signed_in_at->equalTo($first))->toBeTrue();
});

test('only accounts unverified for 30 days and never used are pruned', function () {
    $old = fn () => User::factory()->unverified()->create(['created_at' => now()->subDays(31)]);
    $stale = $old();
    $recent = User::factory()->unverified()->create(['created_at' => now()->subDays(29)]);
    $verified = User::factory()->create(['created_at' => now()->subDays(90)]);
    $signedIn = User::factory()->unverified()->signedIn()->create(['created_at' => now()->subDays(90)]);
    $ordered = $old();
    Order::factory()->for($ordered)->create();
    $withAddress = $old();
    Address::factory()->for($withAddress)->create();
    $withWishlist = $old();
    WishlistItem::factory()->for($withWishlist)->create();

    Artisan::call('model:prune', ['--model' => [User::class]]);

    $kept = [$recent, $verified, $signedIn, $ordered, $withAddress, $withWishlist];
    expect(User::query()->orderBy('id')->pluck('id')->all())
        ->toBe(collect($kept)->pluck('id')->sort()->values()->all())
        ->and($stale->fresh())->toBeNull();
});

test('the prune re-checks the account under lock: an order or a sign-in since the selection keeps it', function () {
    $ordered = User::factory()->unverified()->create(['created_at' => now()->subDays(31)]);
    $signedIn = User::factory()->unverified()->create(['created_at' => now()->subDays(31)]);
    $selected = User::query()->whereKey([$ordered->id, $signedIn->id])->get();

    // between model:prune's selection and the delete
    $order = Order::factory()->for($ordered)->create();
    $signedIn->forceFill(['first_signed_in_at' => now()])->save();

    expect($selected->map->prune()->all())->toBe([false, false])
        ->and($ordered->fresh())->not->toBeNull()
        ->and($signedIn->fresh())->not->toBeNull()
        ->and($order->fresh()->user_id)->toBe($ordered->id);
});

test('the pruning runs daily from the scheduler', function () {
    $events = collect(app(Schedule::class)->events())
        ->filter(fn ($event) => str_contains($event->command ?? '', 'model:prune') && str_contains($event->command, 'User'));

    expect($events)->toHaveCount(1)
        ->and($events->first()->expression)->toBe('0 0 * * *');
});
