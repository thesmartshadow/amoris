<?php

namespace App\Policies;

use App\Domain\Auth\AdminPermission;
use App\Models\Admin;
use App\Models\User;
use App\Policies\Concerns\AuthorizesAdmins;
use App\Policies\Concerns\DeniesBulkAndCopy;

/**
 * Customer accounts as seen from the panel. Customers edit their own profile through the account
 * pages, which act on the authenticated user only.
 */
class UserPolicy
{
    use AuthorizesAdmins, DeniesBulkAndCopy;

    public function viewAny(User|Admin $actor): bool
    {
        return $this->adminMay($actor, AdminPermission::CustomersView);
    }

    public function view(User|Admin $actor, User $customer): bool
    {
        if ($actor instanceof User) {
            return $actor->id === $customer->id;
        }

        return $this->adminMay($actor, AdminPermission::CustomersView);
    }

    public function create(User|Admin $actor): bool
    {
        return false;
    }

    public function update(User|Admin $actor, User $customer): bool
    {
        return $actor instanceof User && $actor->id === $customer->id;
    }

    public function delete(User|Admin $actor, User $customer): bool
    {
        return $actor instanceof User && $actor->id === $customer->id;
    }
}
