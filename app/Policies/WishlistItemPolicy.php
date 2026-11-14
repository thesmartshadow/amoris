<?php

namespace App\Policies;

use App\Domain\Auth\AdminPermission;
use App\Models\Admin;
use App\Models\User;
use App\Models\WishlistItem;
use App\Policies\Concerns\AuthorizesAdmins;

class WishlistItemPolicy
{
    use AuthorizesAdmins;

    public function viewAny(User|Admin $actor): bool
    {
        return $actor instanceof User || $this->adminMay($actor, AdminPermission::CustomersView);
    }

    public function view(User|Admin $actor, WishlistItem $item): bool
    {
        if ($actor instanceof User) {
            return $item->user_id === $actor->id;
        }

        return $this->adminMay($actor, AdminPermission::CustomersView);
    }

    public function create(User|Admin $actor): bool
    {
        return $actor instanceof User;
    }

    public function delete(User|Admin $actor, WishlistItem $item): bool
    {
        return $actor instanceof User && $item->user_id === $actor->id;
    }
}
