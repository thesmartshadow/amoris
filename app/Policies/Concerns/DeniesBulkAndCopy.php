<?php

namespace App\Policies\Concerns;

use App\Models\Admin;
use App\Models\User;

/**
 * Explicit answers for Filament's bulk / restore / reorder / replicate abilities (the panel runs in
 * strict authorization mode, so a missing method is an error, never an implicit allow).
 */
trait DeniesBulkAndCopy
{
    public function deleteAny(User|Admin $actor): bool
    {
        return false;
    }

    public function restoreAny(User|Admin $actor): bool
    {
        return false;
    }

    public function forceDeleteAny(User|Admin $actor): bool
    {
        return false;
    }

    public function reorder(User|Admin $actor): bool
    {
        return false;
    }

    public function replicate(User|Admin $actor, mixed $model): bool
    {
        return false;
    }

    public function restore(User|Admin $actor, mixed $model): bool
    {
        return false;
    }

    public function forceDelete(User|Admin $actor, mixed $model): bool
    {
        return false;
    }
}
