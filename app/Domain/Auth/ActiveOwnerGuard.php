<?php

namespace App\Domain\Auth;

use App\Domain\Auth\Exceptions\LastActiveOwner;
use App\Enums\AdminRole;
use App\Models\Admin;
use Illuminate\Support\Facades\DB;

/**
 * The store always keeps at least one active owner. Call inside the transaction that deactivates,
 * demotes or deletes an admin: it locks every active owner row (id order), so two owners demoting
 * each other at the same moment are serialized and the second one is refused. The admins trigger
 * (migration 2026_11_16_100000) is the database backstop for paths that skip this class.
 */
final class ActiveOwnerGuard
{
    /**
     * @throws LastActiveOwner when $admin is an active owner and no other active owner exists.
     */
    public function ensureAnotherActiveOwner(Admin $admin): void
    {
        $activeOwnerIds = Admin::query()
            ->where('role', AdminRole::Owner)
            ->where('is_active', true)
            ->orderBy('id')
            ->lockForUpdate()
            ->pluck('id');

        if ($activeOwnerIds->contains($admin->id) && $activeOwnerIds->count() < 2) {
            throw new LastActiveOwner;
        }
    }

    /**
     * Runs $change in a transaction after the check when it removes an active owner.
     *
     * @template T
     *
     * @param  callable(): T  $change
     * @return T
     */
    public function guard(Admin $admin, bool $removesActiveOwner, callable $change): mixed
    {
        return DB::transaction(function () use ($admin, $removesActiveOwner, $change): mixed {
            if ($removesActiveOwner) {
                $this->ensureAnotherActiveOwner($admin);
            }

            return $change();
        });
    }
}
