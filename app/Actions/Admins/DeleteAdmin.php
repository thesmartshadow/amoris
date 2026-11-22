<?php

namespace App\Actions\Admins;

use App\Domain\Auth\ActiveOwnerGuard;
use App\Domain\Auth\AdminAuditLog;
use App\Domain\Auth\Exceptions\LastActiveOwner;
use App\Enums\AdminAuditAction;
use App\Enums\AdminRole;
use App\Models\Admin;
use Illuminate\Support\Facades\Gate;

/**
 * Deletes a staff account (AdminPolicy: never an owner, never oneself — demote first). The owner
 * check stays here too so the invariant does not depend on the policy alone.
 */
final class DeleteAdmin
{
    public function __construct(private ActiveOwnerGuard $owners, private AdminAuditLog $audit) {}

    /**
     * @throws LastActiveOwner
     */
    public function __invoke(Admin $actor, Admin $admin): void
    {
        Gate::forUser($actor)->authorize('delete', $admin);

        $this->owners->guard($admin, $admin->role === AdminRole::Owner && $admin->is_active, function () use ($actor, $admin): void {
            $this->audit->record($actor, $admin, AdminAuditAction::Deleted, ['name' => $admin->name, 'role' => $admin->role->value]);
            $admin->delete();
        });
    }
}
