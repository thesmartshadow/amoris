<?php

namespace App\Policies;

use App\Domain\Auth\AdminPermission;
use App\Enums\AdminRole;
use App\Models\Admin;
use App\Models\User;
use App\Policies\Concerns\AuthorizesAdmins;
use App\Policies\Concerns\DeniesBulkAndCopy;

/**
 * Admin accounts and their permissions.
 * - Nobody edits (role, permissions, activity) or deletes the account they are signed in with;
 *   own name/password belong to a separate profile page.
 * - Only the owner touches an owner account or changes anyone's role (admins.manage cannot mint owners).
 * - A permission can only be granted by someone who holds it.
 */
class AdminPolicy
{
    use AuthorizesAdmins, DeniesBulkAndCopy;

    public function viewAny(User|Admin $actor): bool
    {
        return $this->adminMay($actor, AdminPermission::AdminsManage);
    }

    public function view(User|Admin $actor, Admin $admin): bool
    {
        return $this->adminMay($actor, AdminPermission::AdminsManage);
    }

    /** New accounts are always staff; the Action sets the role, never the form. */
    public function create(User|Admin $actor): bool
    {
        return $this->adminMay($actor, AdminPermission::AdminsManage);
    }

    public function update(User|Admin $actor, Admin $admin): bool
    {
        return $actor->isNot($admin)
            && ($admin->role !== AdminRole::Owner || $this->isOwner($actor))
            && $this->adminMay($actor, AdminPermission::AdminsManage);
    }

    public function changeRole(User|Admin $actor, Admin $admin): bool
    {
        return $this->isOwner($actor) && $actor->isNot($admin);
    }

    public function grantPermission(User|Admin $actor, Admin $admin, AdminPermission $permission): bool
    {
        return $this->update($actor, $admin)
            && $actor instanceof Admin
            && $actor->holds($permission);
    }

    public function delete(User|Admin $actor, Admin $admin): bool
    {
        return $admin->role !== AdminRole::Owner
            && $actor->isNot($admin)
            && $this->adminMay($actor, AdminPermission::AdminsManage);
    }
}
