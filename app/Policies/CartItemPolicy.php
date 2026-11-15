<?php

namespace App\Policies;

use App\Models\Admin;
use App\Models\CartItem;
use App\Models\User;
use App\Policies\Concerns\DeniesBulkAndCopy;

class CartItemPolicy
{
    use DeniesBulkAndCopy;

    public function update(User|Admin $actor, CartItem $item): bool
    {
        return $this->ownsCartOf($actor, $item);
    }

    public function delete(User|Admin $actor, CartItem $item): bool
    {
        return $this->ownsCartOf($actor, $item);
    }

    private function ownsCartOf(User|Admin $actor, CartItem $item): bool
    {
        return $actor instanceof User && $item->cart()->where('user_id', $actor->id)->exists();
    }
}
