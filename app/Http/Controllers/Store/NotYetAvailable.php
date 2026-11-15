<?php

namespace App\Http\Controllers\Store;

use App\Http\Controllers\Controller;

/**
 * Routes whose pages arrive in a later phase (product, search, brand, category: P05; wishlist: P06;
 * cart: P07). Registered now so every storefront link is a named route; until then they answer
 * with the store's own 404 page. Each phase replaces its route's action.
 */
class NotYetAvailable extends Controller
{
    public function __invoke(): never
    {
        abort(404);
    }
}
