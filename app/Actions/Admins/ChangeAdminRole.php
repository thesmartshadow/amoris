<?php

namespace App\Actions\Admins;

use App\Domain\Auth\ActiveOwnerGuard;
use App\Domain\Auth\AdminAuditLog;
use App\Domain\Auth\AdminPermission;
use App\Domain\Auth\Exceptions\LastActiveOwner;
use App\Enums\AdminAuditAction;
use App\Enums\AdminRole;
use App\Models\Admin;
use Illuminate\Support\Facades\Gate;

/**
 * Owner-only: promote staff to owner or demote another owner to staff (never oneself, never the
 * last active owner). A demoted owner gets the shared staff role.
 */
final class ChangeAdminRole
{
    public function __construct(private ActiveOwnerGuard $owners, private AdminAuditLog $audit) {}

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

        return $this->owners->guard($admin, $removesActiveOwner, function () use ($actor, $admin, $role): Admin {
            $from = $admin->role;
            $admin->forceFill(['role' => $role])->save();
            $this->audit->record($actor, $admin, AdminAuditAction::RoleChanged, ['from' => $from->value, 'to' => $role->value]);

            if ($role === AdminRole::Staff && ! $admin->hasRole(AdminPermission::STAFF_ROLE)) {
                $admin->assignRole(AdminPermission::STAFF_ROLE);
            }

            return $admin;
        });
    }
}
