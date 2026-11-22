<?php

namespace App\Http\Middleware;

use App\Models\Admin;
use Closure;
use Filament\Facades\Filament;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * P09: the panel's "MFA required" middleware (AdminPanelProvider). Filament marks every panel page
 * as requiring MFA; this narrows it to the accounts that must use it — owners always, staff when
 * an owner set `mfa_required` — and sends them to the set-up page until an app is enrolled.
 * Also persistent (Livewire updates) and on the panel's own routes (order print).
 */
final class RequireAdminMultiFactor
{
    public function handle(Request $request, Closure $next): Response
    {
        $admin = Filament::auth()->user();

        if (! $admin instanceof Admin || ! $admin->mustUseMultiFactor() || $admin->hasMultiFactor()) {
            return $next($request);
        }

        return redirect()->guest(Filament::getSetUpRequiredMultiFactorAuthenticationUrl());
    }
}
