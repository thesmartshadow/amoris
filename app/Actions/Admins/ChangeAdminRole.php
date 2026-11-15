<?php

namespace App\Actions\Admins;

use App\Domain\Auth\ActiveOwnerGuard;
use App\Domain\Auth\AdminPermission;
use App\Domain\Auth\Exceptions\LastActiveOwner;
use App\Enums\AdminRole;
use App\Models\Admin;
use Illuminate\Support\Facades\Gate;

/**
 * Owner-only: promote staff to owner or demote another owner to staff (never oneself, never the
 * last active owner). A demoted owner gets the shared staff role.
 */
final class ChangeAdminRole
{
    public function __construct(private ActiveOwnerGuard $owners) {}

    /**
     * @throws LastActiveOwner
     */
    public function __invoke(Admin $actor, Admin $admin, AdminRole $role): Admin
    {
        Gate::forUser($actor)->authorize('changeRole', $admin);

        if ($admin->role === $role) {
            return $admin;
        }

        $removesActiveOwner = $admin->role === AdminRole::Owner && $admin->is_active;

        return $this->owners->guard($admin, $removesActiveOwner, function () use ($admin, $role): Admin {
            $admin->forceFill(['role' => $role])->save();

            if ($role === AdminRole::Staff && ! $admin->hasRole(AdminPermission::STAFF_ROLE)) {
                $admin->assignRole(AdminPermission::STAFF_ROLE);
            }

            return $admin;
        });
    }
}
