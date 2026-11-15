<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Production-safe reference data first; the sample catalog and test customer only outside
     * production.
     */
    public function run(): void
    {
        $this->call([
            PermissionSeeder::class,
            OwnerSeeder::class,
            GovernorateSeeder::class,
            HomeSectionSeeder::class,
        ]);

        if (app()->environment(['local', 'testing'])) {
            $this->call(SampleCatalogSeeder::class);

            User::query()->firstOrCreate(['email' => 'test@example.com'], [
                'name' => 'Test User',
                'password' => 'password',
                'email_verified_at' => now(),
            ]);
        }
    }
}
