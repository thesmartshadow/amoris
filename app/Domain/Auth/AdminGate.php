<?php

namespace App\Domain\Auth;

use App\Models\Admin;

/**
 * Gate::before for the admin guard. It never short-circuits a policy with "allow":
 * - an inactive admin is denied everything;
 * - a raw permission name (`can('settings.manage')`) is answered here, after the activity check
 *   (spatie's own gate hook is disabled, it ran before this one and ignored is_active);
 * - everything else goes to the policies, where the owner counts as holding every permission but
 *   structural rules (no order deletion, append-only ledgers, valid transitions, no self-edit) apply
 *   to the owner too.
 *
 * @param  array<int, mixed>  $arguments
 */
final class AdminGate
{
    /**
     * @param  array<int, mixed>  $arguments
     */
    public static function before(mixed $actor, string $ability, array $arguments): ?bool
    {
        if (! $actor instanceof Admin) {
            return null;
        }

        if (! $actor->is_active) {
            return false;
        }

        $permission = AdminPermission::tryFrom($ability);

        return $permission === null ? null : $actor->holds($permission);
    }
}
