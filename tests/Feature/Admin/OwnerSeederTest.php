<?php

use App\Enums\AdminRole;
use App\Models\Admin;
use Database\Seeders\OwnerSeeder;
use Filament\Auth\Pages\Login;
use Illuminate\Support\Facades\Hash;
use Livewire\Livewire;

beforeEach(function () {
    config(['amoris.owner' => [
        'name' => 'Owner',
        'email' => 'owner@amoris.test',
        'password' => 'first-secret-123',
    ]]);
});

test('the owner admin is seeded from env config', function () {
    $this->seed(OwnerSeeder::class);

    $owner = Admin::query()->sole();

    expect($owner->email)->toBe('owner@amoris.test')
        ->and($owner->role)->toBe(AdminRole::Owner)
        ->and($owner->is_active)->toBeTrue()
        ->and(Hash::check('first-secret-123', $owner->password))->toBeTrue();
});

test('the seeded owner can sign in to the panel', function () {
    $this->seed(OwnerSeeder::class);

    Livewire::test(Login::class)
        ->fillForm(['email' => 'owner@amoris.test', 'password' => 'first-secret-123'])
        ->call('authenticate')
        ->assertHasNoFormErrors();

    $this->assertAuthenticatedAs(Admin::query()->sole(), 'admin');
});

test('seeding again does not duplicate the owner or reset the password', function () {
    $this->seed(OwnerSeeder::class);
    config(['amoris.owner.password' => 'changed-in-env-456']);
    $this->seed(OwnerSeeder::class);

    expect(Admin::query()->count())->toBe(1)
        ->and(Hash::check('first-secret-123', Admin::query()->sole()->password))->toBeTrue();
});

test('nothing is seeded without owner credentials', function () {
    config(['amoris.owner.email' => null]);

    $this->seed(OwnerSeeder::class);

    expect(Admin::query()->count())->toBe(0);
});

test('P09: a weak OWNER_PASSWORD is refused, nothing is seeded', function () {
    config(['amoris.owner.email' => 'weak@amoris.test', 'amoris.owner.password' => 'short']);

    $this->seed(OwnerSeeder::class);

    expect(Admin::query()->where('email', 'weak@amoris.test')->exists())->toBeFalse();
});
