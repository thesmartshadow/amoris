<?php

namespace App\Models;

use App\Domain\Auth\AdminPermission;
use App\Enums\AdminRole;
use Database\Factories\AdminFactory;
use Filament\Models\Contracts\FilamentUser;
use Filament\Panel;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Spatie\Permission\Traits\HasRoles;

/**
 * Store staff and owner accounts. Separate table and `admin` guard: a customer
 * (App\Models\User, guard `web`) can never authenticate into the panel.
 *
 * @property int $id
 * @property string $name
 * @property string $email
 * @property string $password
 * @property AdminRole $role
 * @property bool $is_active
 * @property string|null $remember_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['name', 'email', 'password', 'is_active'])]
#[Hidden(['password', 'remember_token'])]
class Admin extends Authenticatable implements FilamentUser
{
    /** @use HasFactory<AdminFactory> */
    use HasFactory, HasRoles, Notifiable;

    /** Spatie permissions live on the `admin` guard. */
    protected string $guard_name = 'admin';

    /**
     * The owner holds every permission; staff hold what their roles/direct grants give them.
     * `role` is not fillable: only the owner changes it (AdminPolicy::changeRole), via forceFill.
     */
    public function holds(AdminPermission $permission): bool
    {
        if (! $this->is_active) {
            return false;
        }

        return $this->role === AdminRole::Owner
            || $this->checkPermissionTo($permission->value, AdminPermission::GUARD);
    }

    public function canAccessPanel(Panel $panel): bool
    {
        return $panel->getId() === 'admin' && $this->is_active;
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'password' => 'hashed',
            'role' => AdminRole::class,
            'is_active' => 'boolean',
        ];
    }
}
