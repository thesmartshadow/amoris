<?php

namespace App\Domain\Settings;

use App\Models\Admin;
use Closure;

/**
 * Who is changing store settings right now, for the audit trail. Set explicitly by SaveSettings so
 * the audit never depends on the request's auth guard (queues, CLI and tests have none).
 */
final class SettingsActor
{
    private ?int $adminId = null;

    /**
     * @template T
     *
     * @param  Closure(): T  $change
     * @return T
     */
    public function as(Admin $admin, Closure $change): mixed
    {
        $previous = $this->adminId;
        $this->adminId = $admin->id;

        try {
            return $change();
        } finally {
            $this->adminId = $previous;
        }
    }

    public function adminId(): ?int
    {
        return $this->adminId;
    }
}
