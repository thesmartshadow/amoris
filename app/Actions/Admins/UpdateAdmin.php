<?php

namespace App\Actions\Admins;

use App\Domain\Auth\AccountSignInLimit;
use App\Domain\Auth\ActiveOwnerGuard;
use App\Domain\Auth\AdminAuditLog;
use App\Domain\Auth\AdminPermission;
use App\Domain\Auth\Exceptions\LastActiveOwner;
use App\Enums\AdminAuditAction;
use App\Enums\AdminRole;
use App\Models\Admin;
use Illuminate\Support\Facades\Gate;

/**
 * Edits another admin's account (name, email, password, active) and extra permissions. Never the
 * signed-in account (that is the profile page) and never the last active owner's activity.
 */
final class UpdateAdmin
{
    public function __construct(private ActiveOwnerGuard $owners, private SyncAdminPermissions $syncPermissions, private AdminAuditLog $audit) {}

    /**
     * @param  array{name?: string, email?: string, password?: string|null, is_active?: bool}  $data
     * @param  list<AdminPermission>|null  $extraPermissions  null = leave unchanged
     *
     * @throws LastActiveOwner
     */
    public function __invoke(Admin $actor, Admin $admin, array $data, ?array $extraPermissions = null): Admin
    {
        Gate::forUser($actor)->authorize('update', $admin);

        $attributes = array_intersect_key($data, array_flip(['name', 'email', 'password', 'is_active']));

        if (($attributes['password'] ?? null) === null || $attributes['password'] === '') {
            unset($attributes['password']);
        }

        $changesEmail = array_key_exists('email', $attributes) && $attributes['email'] !== $admin->email;

        if ($changesEmail || array_key_exists('password', $attributes)) {
            Gate::forUser($actor)->authorize('changeCredentials', $admin);
        }

        $deactivates = array_key_exists('is_active', $attributes) && $attributes['is_active'] === false;
        $removesActiveOwner = $deactivates && $admin->role === AdminRole::Owner && $admin->is_active;

        return $this->owners->guard($admin, $removesActiveOwner, function () use ($actor, $admin, $attributes, $extraPermissions): Admin {
            $admin->fill($attributes);
            $fields = array_keys($admin->getDirty());
            $admin->save();

            // a password set by the owner unlocks an account capped by failed sign-ins (P09)
            if (in_array('password', $fields, true)) {
                app(AccountSignInLimit::class)->clear('admin', $admin->email);
            }

            if ($fields !== []) {
                // field names, and the new values of the non-secret ones
                $this->audit->record($actor, $admin, AdminAuditAction::Updated, [
                    'fields' => $fields,
                    'values' => array_intersect_key($admin->only(['name', 'email', 'is_active']), array_flip($fields)),
                ]);
            }

            if ($extraPermissions !== null) {
                ($this->syncPermissions)($actor, $admin, $extraPermissions);
            }

            return $admin;
        });
    }
}
