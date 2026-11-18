<?php

use App\Models\Order;
use App\Models\User;
use App\Notifications\ResetCustomerPassword;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Notification;

/*
 * Pre-account-takeover (Ali, §12.4): someone who registered a victim's email before them cannot
 * keep a foothold — a password reset through the emailed link ends every session and remember-me
 * token and proves the email, and unverified accounts without orders are pruned after 30 days.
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

test('unverified accounts with no orders are pruned after 30 days; others stay', function () {
    $stale = User::factory()->unverified()->create(['created_at' => now()->subDays(31)]);
    $recent = User::factory()->unverified()->create(['created_at' => now()->subDays(29)]);
    $verified = User::factory()->create(['created_at' => now()->subDays(90)]);
    $ordered = User::factory()->unverified()->create(['created_at' => now()->subDays(90)]);
    Order::factory()->for($ordered)->create();

    Artisan::call('model:prune', ['--model' => [User::class]]);

    expect(User::query()->pluck('id')->sort()->values()->all())
        ->toBe(collect([$recent->id, $verified->id, $ordered->id])->sort()->values()->all())
        ->and($stale->fresh())->toBeNull();
});

test('the pruning runs daily from the scheduler', function () {
    $events = collect(app(Schedule::class)->events())
        ->filter(fn ($event) => str_contains($event->command ?? '', 'model:prune') && str_contains($event->command, 'User'));

    expect($events)->toHaveCount(1)
        ->and($events->first()->expression)->toBe('0 0 * * *');
});
