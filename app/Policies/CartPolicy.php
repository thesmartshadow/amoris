<?php

namespace App\Policies;

use App\Models\Admin;
use App\Models\Cart;
use App\Models\User;
use App\Policies\Concerns\DeniesBulkAndCopy;

/**
 * A signed-in customer's own cart. Guest carts are resolved from the session token by the cart
 * resolver (P07), never looked up by id from a request.
 */
class CartPolicy
{
    use DeniesBulkAndCopy;

    public function view(User|Admin $actor, Cart $cart): bool
    {
        return $actor instanceof User && $cart->user_id === $actor->id;
    }

    public function update(User|Admin $actor, Cart $cart): bool
    {
        return $actor instanceof User && $cart->user_id === $actor->id;
    }

    public function delete(User|Admin $actor, Cart $cart): bool
    {
        return $actor instanceof User && $cart->user_id === $actor->id;
    }
}
