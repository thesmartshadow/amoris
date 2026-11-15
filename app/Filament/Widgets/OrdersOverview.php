<?php

namespace App\Filament\Widgets;

use App\Domain\Auth\AdminPermission;
use App\Enums\OrderStatus;
use App\Filament\Resources\Orders\OrderResource;
use App\Models\Admin;
use App\Models\Order;
use Filament\Facades\Filament;
use Filament\Widgets\StatsOverviewWidget;
use Filament\Widgets\StatsOverviewWidget\Stat;

/**
 * Orders by status (orders.view): what needs handling now. No money here — see FinanceOverview.
 */
class OrdersOverview extends StatsOverviewWidget
{
    protected static ?int $sort = 1;

    protected ?string $pollingInterval = '60s';

    public static function canView(): bool
    {
        $admin = Filament::auth()->user();

        return $admin instanceof Admin && $admin->holds(AdminPermission::OrdersView);
    }

    protected function getStats(): array
    {
        $counts = Order::query()
            ->whereIn('status', [OrderStatus::New, OrderStatus::Confirmed, OrderStatus::Preparing])
            ->selectRaw('status, count(*) as aggregate')
            ->groupBy('status')
            ->pluck('aggregate', 'status');
        $unknownFee = Order::query()->whereNull('delivery_fee')->whereIn('status', [OrderStatus::New, OrderStatus::Confirmed, OrderStatus::Preparing])->count();
        $url = fn (OrderStatus $status): string => OrderResource::getUrl('index', ['filters' => ['status' => ['values' => [$status->value]]]]);

        return [
            Stat::make(__('admin.dashboard.orders_new'), (int) ($counts[OrderStatus::New->value] ?? 0))
                ->description(__('admin.dashboard.orders_new_help'))
                ->color('warning')
                ->url($url(OrderStatus::New)),
            Stat::make(__('admin.dashboard.orders_confirmed'), (int) ($counts[OrderStatus::Confirmed->value] ?? 0))->url($url(OrderStatus::Confirmed)),
            Stat::make(__('admin.dashboard.orders_preparing'), (int) ($counts[OrderStatus::Preparing->value] ?? 0))->url($url(OrderStatus::Preparing)),
            Stat::make(__('admin.dashboard.orders_unknown_fee'), $unknownFee)->color($unknownFee > 0 ? 'warning' : 'gray'),
        ];
    }
}
