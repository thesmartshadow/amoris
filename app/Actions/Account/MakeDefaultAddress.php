<?php

namespace App\Actions\Account;

use App\Models\Address;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * One of the customer's own addresses becomes the default; the previous default is cleared.
 * Choosing it is a review: a flagged address (P08 step 0) is no longer flagged.
 */
final class MakeDefaultAddress
{
    public function __invoke(User $user, Address $address): void
    {
        abort_unless($address->user_id === $user->id, 404);

        DB::transaction(function () use ($user, $address): void {
            Address::query()->where('user_id', $user->id)->lockForUpdate()->pluck('id');
            Address::query()->where('user_id', $user->id)->whereKeyNot($address->id)->where('is_default', true)->update(['is_default' => false]);
            Address::query()->whereKey($address->id)->where('user_id', $user->id)->update(['is_default' => true, 'needs_review' => false]);
        });
    }
}
