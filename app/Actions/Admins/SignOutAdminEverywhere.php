<?php

namespace App\Actions\Admins;

use App\Domain\Auth\AdminAuditLog;
use App\Domain\Auth\AdminDeviceTrust;
use App\Enums\AdminAuditAction;
use App\Models\Admin;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * P10a (owner decision): "sign out all devices" — every remembered device, "remember me" cookie and
 * other panel session of the account ends; its next sign-in asks for the password and the app code.
 * The actor's own current session stays (AdminDeviceTrust::keepCurrentSession).
 */
final class SignOutAdminEverywhere
{
    public function __construct(private AdminDeviceTrust $devices, private AdminAuditLog $audit) {}

    public function __invoke(Admin $actor, Admin $admin): void
    {
        Gate::forUser($actor)->authorize('signOutEverywhere', $admin);

        DB::transaction(function () use ($actor, $admin): void {
            $this->devices->revokeEverywhere($admin);
            $this->audit->record($actor, $admin, AdminAuditAction::SignedOutEverywhere);
        });
    }
}
