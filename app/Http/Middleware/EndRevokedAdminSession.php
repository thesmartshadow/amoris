<?php

namespace App\Http\Middleware;

use App\Domain\Auth\AdminDeviceTrust;
use App\Models\Admin;
use Closure;
use Filament\Facades\Filament;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * P10a: a panel session that signed in before the account's last revocation (an owner's "sign out
 * all devices", a new password, an authenticator change — AdminDeviceTrust) is ended here, on its
 * next page or Livewire request.
 */
final class EndRevokedAdminSession
{
    public function __construct(private AdminDeviceTrust $devices) {}

    public function handle(Request $request, Closure $next): Response
    {
        $admin = Filament::auth()->user();

        if (! $admin instanceof Admin || ! $this->devices->sessionRevoked($admin, $request)) {
            return $next($request);
        }

        Filament::auth()->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->guest(Filament::getLoginUrl());
    }
}
