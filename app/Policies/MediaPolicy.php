<?php

namespace App\Policies;

use App\Domain\Auth\AdminPermission;
use App\Models\Admin;
use App\Models\User;
use App\Policies\Concerns\AuthorizesAdmins;
use App\Policies\Concerns\DeniesBulkAndCopy;
use Spatie\MediaLibrary\MediaCollections\Models\Media;

/**
 * Media rows are managed through their owner model (product, brand, banner) forms, whose own policy applies; direct media edits are denied. Verify the Filament upload fields in P03.
 */
class MediaPolicy
{
    use AuthorizesAdmins, DeniesBulkAndCopy;

    public function viewAny(User|Admin $actor): bool
    {
        return $this->adminMay($actor, AdminPermission::ProductsView);
    }

    public function view(User|Admin $actor, Media $model): bool
    {
        return $this->adminMay($actor, AdminPermission::ProductsView);
    }

    public function create(User|Admin $actor): bool
    {
        return false;
    }

    public function update(User|Admin $actor, Media $model): bool
    {
        return false;
    }

    public function delete(User|Admin $actor, Media $model): bool
    {
        return false;
    }
}
