<?php

namespace App\Actions\Admins;

use App\Domain\Auth\AdminAuditLog;
use App\Enums\AdminAuditAction;
use App\Models\Admin;
use Illuminate\Support\Facades\Gate;

/**
 * P09: an owner requires (or stops requiring) an authenticator app for one staff account. From
 * the next page the staff member opens, the panel sends them to the set-up page until they enrol.
 */
final class SetAdminMfaRequirement
{
    public function __construct(private AdminAuditLog $audit) {}

    public function __invoke(Admin $actor, Admin $admin, bool $required): Admin
    {
        Gate::forUser($actor)->authorize('requireMfa', $admin);

        if ($admin->mfa_required === $required) {
            return $admin;
        }

        $admin->forceFill(['mfa_required' => $required])->save();
        $this->audit->record($actor, $admin, AdminAuditAction::MfaRequirementChanged, ['required' => $required]);

        return $admin;
    }
}
