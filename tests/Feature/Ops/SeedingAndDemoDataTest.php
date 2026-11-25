<?php

use App\Enums\AdminRole;
use App\Models\Admin;
use App\Models\Brand;
use App\Models\Governorate;
use App\Models\HomeSection;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\GovernorateSeeder;
use Database\Seeders\PermissionSeeder;
use Spatie\Permission\Models\Role;

// P10a: production seeding creates one account — the owner — and only the reference data the
// store needs to run (permissions + staff role, governorates, the default home layout); the demo
// catalog and test customers exist only in development, where amoris:delete-demo-data removes them.

test('production seeding: the owner and reference data, nothing else', function () {
    app()->detectEnvironment(fn () => 'production');
    config(['amoris.owner' => ['name' => 'Owner', 'email' => 'owner@amoris.iq', 'password' => 'A-Strong-Owner-Pass-2026']]);

    $this->artisan('db:seed', ['--class' => DatabaseSeeder::class, '--force' => true])->assertSuccessful();

    expect(Admin::query()->pluck('email')->all())->toBe(['owner@amoris.iq'])
        ->and(Admin::query()->first()->role)->toBe(AdminRole::Owner)
        ->and(User::query()->count())->toBe(0)
        ->and(Product::query()->count())->toBe(0)
        ->and(Brand::query()->count())->toBe(0)
        ->and(Order::query()->count())->toBe(0)
        ->and(Governorate::query()->count())->toBe(count(GovernorateSeeder::GOVERNORATES))
        ->and(HomeSection::query()->count())->toBeGreaterThan(0)
        ->and(Role::query()->where('guard_name', 'admin')->exists())->toBeTrue();
});

test('delete-demo-data refuses outside development', function () {
    app()->detectEnvironment(fn () => 'production');

    $this->artisan('amoris:delete-demo-data', ['--force' => true])->assertFailed();
});

test('delete-demo-data empties the catalog, customers and orders, and keeps the real admins and reference data', function () {
    $this->seed(PermissionSeeder::class);
    $this->seed(GovernorateSeeder::class);
    $owner = Admin::factory()->owner()->create(['email' => 'real-owner@amoris.iq']);
    $demoOwner = Admin::factory()->owner()->create(['email' => 'demo-owner@amoris.test']);
    $demoStaff = Admin::factory()->create(['email' => 'staff1@demo.amoris.test']);
    Order::factory()->count(2)->create();
    Product::factory()->count(3)->create();
    User::factory()->create(['email' => 'test@example.com']);

    $this->artisan('amoris:delete-demo-data', ['--force' => true])->assertSuccessful();

    expect(Product::query()->count())->toBe(0)
        ->and(Brand::query()->count())->toBe(0)
        ->and(Order::query()->count())->toBe(0)
        ->and(User::query()->count())->toBe(0)
        ->and(Admin::query()->pluck('email')->all())->toBe(['real-owner@amoris.iq'])
        ->and(Governorate::query()->count())->toBe(count(GovernorateSeeder::GOVERNORATES));
});
