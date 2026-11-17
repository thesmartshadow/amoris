<?php

namespace App\Actions\Wishlist;

use App\Models\Product;
use App\Models\User;
use App\Models\WishlistItem;
use Illuminate\Database\UniqueConstraintViolationException;

/**
 * Adds or removes a product on the customer's own wishlist (the user always comes from the
 * session, never from input). Returns whether the product is on the list afterwards.
 */
final class ToggleWishlist
{
    public function __invoke(User $user, Product $product): bool
    {
        $deleted = WishlistItem::query()->where('user_id', $user->id)->where('product_id', $product->id)->delete();

        if ($deleted > 0) {
            return false;
        }

        try {
            $item = new WishlistItem;
            $item->user_id = $user->id;
            $item->product_id = $product->id;
            $item->save();
        } catch (UniqueConstraintViolationException) {
            // a double tap raced us: it is on the list either way
        }

        return true;
    }
}
