<?php

namespace App\Policies;

use App\Domain\Auth\AdminPermission;
use App\Models\Address;
use App\Models\Admin;
use App\Models\User;
use App\Policies\Concerns\AuthorizesAdmins;
use App\Policies\Concerns\DeniesBulkAndCopy;

class AddressPolicy
{
    use AuthorizesAdmins, DeniesBulkAndCopy;

    public function viewAny(User|Admin $actor): bool
    {
        return $actor instanceof User || $this->adminMay($actor, AdminPermission::CustomersView);
    }

    public function view(User|Admin $actor, Address $address): bool
    {
        if ($actor instanceof User) {
            return $address->user_id === $actor->id;
        }

        return $this->adminMay($actor, AdminPermission::CustomersView);
    }

    public function create(User|Admin $actor): bool
    {
        return $actor instanceof User;
    }

    public function update(User|Admin $actor, Address $address): bool
    {
        return $actor instanceof User && $address->user_id === $actor->id;
    }

    public function delete(User|Admin $actor, Address $address): bool
    {
        return $actor instanceof User && $address->user_id === $actor->id;
    }
}
