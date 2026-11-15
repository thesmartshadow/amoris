<?php

use App\Models\Admin;
use Filament\Auth\Pages\Login;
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
