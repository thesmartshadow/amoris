<?php

namespace Database\Seeders;

use App\Enums\AdminRole;
use App\Models\Admin;
use Illuminate\Database\Seeder;

class OwnerSeeder extends Seeder
{
    /**
     * Create the owner admin from OWNER_* env vars. Idempotent: an existing
     * account (matched by email) is left untouched, including its password.
     */
    public function run(): void
    {
        $email = config('amoris.owner.email');
        $password = config('amoris.owner.password');

        if (! is_string($email) || $email === '' || ! is_string($password) || $password === '') {
            $this->command?->warn('OWNER_EMAIL / OWNER_PASSWORD not set: owner admin not seeded.');

            return;
        }

        if (Admin::query()->where('email', $email)->exists()) {
            return;
        }

        (new Admin)->forceFill([
            'name' => (string) config('amoris.owner.name'),
            'email' => $email,
            'password' => $password,
            'role' => AdminRole::Owner,
            'is_active' => true,
        ])->save();
    }
}
