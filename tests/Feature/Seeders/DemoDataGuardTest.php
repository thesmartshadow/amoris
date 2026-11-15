<?php

use App\Models\Governorate;
use App\Models\Product;
use App\Models\User;
use Database\Seeders\AdminDemoSeeder;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\SampleCatalogSeeder;

// P04 owner decision: demo data stays in development. The demo seeders refuse every APP_ENV but
// local, and the main seeder only calls them there. Seeders are invoked directly: `db:seed` itself
// refuses production without --force, which would hide the seeder's own guard.

function runSeeder(string $class): void
{
    app($class)->setContainer(app())->__invoke();
}

test('demo seeders refuse to run outside the local environment', function (string $env, string $seeder) {
    $this->app['env'] = $env;

    expect(fn () => runSeeder($seeder))->toThrow(RuntimeException::class, 'local environment only');
})->with(['production', 'staging', 'testing'])->with([SampleCatalogSeeder::class, AdminDemoSeeder::class]);

test('outside local the database seeder writes reference data only', function () {
    $this->app['env'] = 'production';

    runSeeder(DatabaseSeeder::class);

    expect(Product::query()->count())->toBe(0)
        ->and(User::query()->where('email', 'test@example.com')->exists())->toBeFalse()
        ->and(Governorate::query()->count())->toBe(19);
});
