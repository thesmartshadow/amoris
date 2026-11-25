<?php

namespace App\Actions\Admins;

use App\Domain\Auth\AdminAuditLog;
use App\Domain\Auth\AdminPermission;
use App\Enums\AdminAuditAction;
use App\Enums\AdminRole;
use App\Models\Admin;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * New admin accounts are always active staff with the shared staff role; extra permissions are
 * granted one by one (only ones the actor holds). Owners are made with ChangeAdminRole.
 * P10a (owner decision): new staff need an authenticator app unless an owner switches it off.
 */
final class CreateAdmin
{
    public function __construct(private SyncAdminPermissions $syncPermissions, private AdminAuditLog $audit) {}

    /**
     * @param  array{name: string, email: string, password: string}  $data
     * @param  list<AdminPermission>  $extraPermissions
     * @param  bool  $mfaRequired  only an owner may pass false (anyone else creates with it on)
     */
    public function __invoke(Admin $actor, array $data, array $extraPermissions = [], bool $mfaRequired = true): Admin
    {
        Gate::forUser($actor)->authorize('create', Admin::class);

        $mfaRequired = $mfaRequired || $actor->role !== AdminRole::Owner;

        return DB::transaction(function () use ($actor, $data, $extraPermissions, $mfaRequired): Admin {
            $admin = new Admin;
            $admin->fill([
                'name' => $data['name'],
                'email' => $data['email'],
                'password' => $data['password'],
                'is_active' => true,
            ]);
            $admin->forceFill(['role' => AdminRole::Staff, 'mfa_required' => $mfaRequired])->save();
            $admin->assignRole(AdminPermission::STAFF_ROLE);

            $this->audit->record($actor, $admin, AdminAuditAction::Created, ['role' => AdminRole::Staff->value, 'mfa_required' => $mfaRequired]);
            ($this->syncPermissions)($actor, $admin, $extraPermissions);

            return $admin;
        });
    }
}
