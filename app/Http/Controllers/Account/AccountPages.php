<?php

namespace App\Http\Controllers\Account;

use App\Models\User;
use Illuminate\Http\Request;

/** Shared bits of the account pages: the signed-in customer (route requires `auth:web`). */
trait AccountPages
{
    private function customer(Request $request): User
    {
        $user = $request->user('web');
        abort_unless($user instanceof User, 403);

        return $user;
    }
}
