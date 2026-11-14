<?php

namespace App\Domain\Auth;

use App\Enums\AdminRole;
use App\Models\Admin;
use App\Models\Order;

/**
 * Gate::before rule: inactive admins are denied everything; the owner is allowed everything except
 * a few abilities no one may use (deleting orders, editing or deleting their own admin account). Returning null hands
 * the decision to the policy.
 */
final class OwnerBypass
{
    /**
     * @param  array<int, mixed>  $arguments
     */
    public static function decide(mixed $actor, string $ability, array $arguments): ?bool
    {
        if (! $actor instanceof Admin) {
            return null;
        }

        if (! $actor->is_active) {
            return false;
        }

        if ($actor->role !== AdminRole::Owner || self::isHardDenied($actor, $ability, $arguments)) {
            return null;
        }

        return true;
    }

    /**
     * @param  array<int, mixed>  $arguments
     */
    private static function isHardDenied(Admin $actor, string $ability, array $arguments): bool
    {
        $subject = $arguments[0] ?? null;

        if (in_array($ability, ['delete', 'forceDelete', 'restore'], true)
            && ($subject instanceof Order || $subject === Order::class)) {
            return true;
        }

        return in_array($ability, ['update', 'delete'], true) && $subject instanceof Admin && $subject->is($actor);
    }
}
