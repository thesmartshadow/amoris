<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\Order;
use Filament\Facades\Filament;
use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\Gate;

/**
 * Printable packing sheet of an order (orders.view), in the panel's current language.
 */
class PrintOrder extends Controller
{
    public function __invoke(Order $order): View
    {
        $admin = Filament::auth()->user();
        abort_unless($admin instanceof Admin, 403);
        Gate::forUser($admin)->authorize('view', $order);

        return view('filament.orders.print', [
            'order' => $order,
            'items' => $order->items()->orderBy('id')->get(),
        ]);
    }
}
