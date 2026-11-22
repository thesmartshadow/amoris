<?php

use App\Domain\Auth\AccountSignInLimit;
use App\Filament\Pages\Auth\Login;
use App\Models\Admin;
use Illuminate\Support\Facades\RateLimiter;
use Livewire\Livewire;

test('the admin login is throttled after five attempts', function () {
    $admin = Admin::factory()->create();

    foreach (range(1, 5) as $attempt) {
        Livewire::test(Login::class)
            ->fillForm(['email' => $admin->email, 'password' => 'wrong'])
            ->call('authenticate')
            ->assertHasFormErrors(['email']);
    }

    // The sixth attempt is refused before the password is checked, even with the right one.
    Livewire::test(Login::class)
        ->fillForm(['email' => $admin->email, 'password' => 'password'])
        ->call('authenticate')
        ->assertNotified();

    $this->assertGuest('admin');
});

test('P09: the admin sign-in is capped per account across addresses (10 failures an hour)', function () {
    $admin = Admin::factory()->create();
    $limit = app(AccountSignInLimit::class);

    // failures from many addresses (each stays under Filament's 5/min per address)
    foreach (range(1, 10) as $i) {
        $limit->hit('admin', $admin->email);
    }

    Livewire::test(Login::class)
        ->fillForm(['email' => $admin->email, 'password' => 'password'])
        ->call('authenticate')
        ->assertNotified();
    $this->assertGuest('admin');

    // a wrong password through the panel counts toward the cap
    $limit->clear('admin', $admin->email);
    Livewire::test(Login::class)->fillForm(['email' => $admin->email, 'password' => 'wrong'])->call('authenticate');
    expect(RateLimiter::attempts('signin-account:admin:'.sha1($admin->email)))->toBe(1);
});
