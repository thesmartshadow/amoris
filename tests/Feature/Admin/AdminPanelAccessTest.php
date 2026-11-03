<?php

use App\Models\Admin;
use App\Models\User;
use Filament\Auth\Pages\Login;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;

uses(RefreshDatabase::class);

test('admin login page renders', function () {
    $this->get('/admin/login')->assertOk();
});

test('guests are redirected to the admin login page', function () {
    $this->get('/admin')->assertRedirect('/admin/login');
});

test('a signed-in customer cannot reach the admin panel', function () {
    $this->actingAs(User::factory()->create(), 'web');

    $this->get('/admin')->assertRedirect('/admin/login');
    $this->assertGuest('admin');
});

test('customer credentials are rejected by the admin login', function () {
    $user = User::factory()->create();

    Livewire::test(Login::class)
        ->fillForm(['email' => $user->email, 'password' => 'password'])
        ->call('authenticate')
        ->assertHasFormErrors(['email']);

    $this->assertGuest('admin');
});

test('an active admin can sign in on the admin guard', function () {
    $admin = Admin::factory()->create();

    Livewire::test(Login::class)
        ->fillForm(['email' => $admin->email, 'password' => 'password'])
        ->call('authenticate')
        ->assertHasNoFormErrors();

    $this->assertAuthenticatedAs($admin, 'admin');
    $this->assertGuest('web');
});

test('an active admin can open the dashboard', function () {
    $this->actingAs(Admin::factory()->create(), 'admin');

    $this->get('/admin')->assertOk();
});

test('an inactive admin is forbidden', function () {
    $this->actingAs(Admin::factory()->inactive()->create(), 'admin');

    $this->get('/admin')->assertForbidden();
});
