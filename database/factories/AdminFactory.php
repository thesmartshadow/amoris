<?php

namespace Database\Factories;

use App\Enums\AdminRole;
use App\Models\Admin;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<Admin>
 */
class AdminFactory extends Factory
{
    /**
     * The current password being used by the factory.
     */
    protected static ?string $password;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'password' => static::$password ??= Hash::make('password'),
            'role' => AdminRole::Staff,
            'is_active' => true,
            'remember_token' => Str::random(10),
        ];
    }

    /** A fixed test TOTP secret (base32), so tests can compute the current code. */
    public const string MFA_SECRET = 'JBSWY3DPEHPK3PXP';

    /**
     * Owners must use an authenticator app (P09), so factory owners come with one enrolled;
     * `withoutMultiFactor()` makes an owner who still has to set it up.
     */
    public function owner(): static
    {
        return $this->state(fn (array $attributes) => ['role' => AdminRole::Owner])->withMultiFactor();
    }

    public function withMultiFactor(): static
    {
        return $this->state(fn (array $attributes) => ['app_authentication_secret' => self::MFA_SECRET]);
    }

    public function withoutMultiFactor(): static
    {
        return $this->state(fn (array $attributes) => ['app_authentication_secret' => null, 'app_authentication_recovery_codes' => null]);
    }

    /** P09: a staff account whose owner requires an authenticator app. */
    public function mfaRequired(): static
    {
        return $this->state(fn (array $attributes) => ['mfa_required' => true]);
    }

    public function inactive(): static
    {
        return $this->state(fn (array $attributes) => ['is_active' => false]);
    }
}
