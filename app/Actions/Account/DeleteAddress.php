<?php

namespace App\Actions\Account;

use App\Models\Address;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * Removes one of the customer's own addresses. When it was the default, the most recently added
 * remaining address takes its place (checkout always has a default while any address exists).
 * Orders keep their own shipping snapshot, so nothing else changes.
 */
final class DeleteAddress
{
    public function __invoke(User $user, Address $address): void
    {
        abort_unless($address->user_id === $user->id, 404);

        DB::transaction(function () use ($user, $address): void {
            Address::query()->where('user_id', $user->id)->lockForUpdate()->pluck('id');
            $wasDefault = Address::query()->whereKey($address->id)->where('user_id', $user->id)->value('is_default');
            Address::query()->whereKey($address->id)->where('user_id', $user->id)->delete();

            if ($wasDefault === true) {
                $next = Address::query()->where('user_id', $user->id)->max('id');

                if ($next !== null) {
                    Address::query()->whereKey($next)->update(['is_default' => true]);
                }
            }
        });
    }
}
