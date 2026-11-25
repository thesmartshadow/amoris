<?php

namespace App\Filament\Auth;

use App\Domain\Auth\AdminDeviceTrust;
use App\Models\Admin;
use Filament\Auth\MultiFactor\Contracts\MultiFactorAuthenticationProvider;
use Filament\Auth\MultiFactor\MultiFactorChallenge;
use Illuminate\Contracts\Auth\Authenticatable;

/**
 * P10a: used by the admin sign-in page only (Login::getMultiFactorChallenge). After the password
 * was accepted, a browser this account trusted within the last 30 days (AdminDeviceTrust) is not
 * asked for the authenticator code; everything else is Filament's challenge.
 */
final class RememberedDeviceChallenge extends MultiFactorChallenge
{
    /** Request attribute read by the sign-in audit (AuditAdminSignIns). */
    public const string REQUEST_ATTRIBUTE = 'amoris_admin_trusted_device';

    public function getFirstEnabledProvider(Authenticatable $user): ?MultiFactorAuthenticationProvider
    {
        if ($user instanceof Admin && app(AdminDeviceTrust::class)->recognises($user, request())) {
            request()->attributes->set(self::REQUEST_ATTRIBUTE, true);

            return null;
        }

        return parent::getFirstEnabledProvider($user);
    }
}
