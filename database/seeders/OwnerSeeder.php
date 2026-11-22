<?php

namespace Database\Seeders;

use App\Enums\AdminRole;
use App\Models\Admin;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;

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

        // P09 (audit S17): the seeded owner password meets the same rules as any admin password
        $check = Validator::make(['password' => $password, 'email' => $email], ['email' => ['email'], 'password' => [Password::defaults()]]);

        if ($check->fails()) {
            $this->command?->error('OWNER_PASSWORD / OWNER_EMAIL rejected: '.$check->errors()->first().' Owner admin not seeded.');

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
