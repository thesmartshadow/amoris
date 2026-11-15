<?php

namespace App\Filament\Support;

use App\Models\Admin;
use Filament\Facades\Filament;

/**
 * The signed-in panel admin, for passing an explicit actor to the domain Actions.
 */
final class Panel
{
    public static function admin(): Admin
    {
        $admin = Filament::auth()->user();

        abort_unless($admin instanceof Admin, 403);

        return $admin;
    }
}
