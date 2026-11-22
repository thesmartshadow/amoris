<?php

namespace App\Actions\Account;

use App\Models\Address;
use App\Models\User;

/**
 * The customer keeps an address flagged for review after their first password reset (P08 step 0):
 * it is theirs, so it is no longer flagged. Editing it or making it the default does the same.
 */
final class KeepAddress
{
    public function __invoke(User $user, Address $address): void
    {
        abort_unless($address->user_id === $user->id, 404);

        Address::query()->whereKey($address->id)->where('user_id', $user->id)->update(['needs_review' => false]);
    }
}
