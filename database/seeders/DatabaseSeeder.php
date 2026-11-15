<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Production-safe reference data first; the demo catalog and test customer only in the local
     * environment (the demo seeders refuse anything else).
     */
    public function run(): void
    {
        $this->call([
            PermissionSeeder::class,
            OwnerSeeder::class,
            GovernorateSeeder::class,
            HomeSectionSeeder::class,
        ]);

        if (app()->environment('local')) {
            $this->call(SampleCatalogSeeder::class);

            User::query()->firstOrCreate(['email' => 'test@example.com'], [
                'name' => 'Test User',
                'password' => 'password',
                'email_verified_at' => now(),
            ]);
        }
    }
}
