<?php

namespace App\Filament\Widgets;

use App\Domain\Auth\AdminPermission;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\Admin;
use App\Models\Order;
use Carbon\CarbonImmutable;
use Filament\Facades\Filament;
use Filament\Widgets\StatsOverviewWidget;
use Filament\Widgets\StatsOverviewWidget\Stat;
use Illuminate\Support\Number;

/**
 * Money on the dashboard (dashboard.finance only): sales today / this week / this month by order
 * placement (cancelled excluded), cash collected this month, and completed orders not yet paid.
 * Periods are Baghdad calendar periods; amounts are integer IQD.
 */
class FinanceOverview extends StatsOverviewWidget
{
    protected static ?int $sort = 2;

    public static function canView(): bool
    {
        $admin = Filament::auth()->user();

        return $admin instanceof Admin && $admin->holds(AdminPermission::DashboardFinance);
    }

    protected function getStats(): array
    {
        $now = CarbonImmutable::now('Asia/Baghdad');
        $money = fn (int $amount): string => Number::format($amount).' '.__('admin.money.iqd');

        $sales = function (CarbonImmutable $from) use ($money, $now): array {
            $row = Order::query()
                ->where('status', '!=', OrderStatus::Cancelled)
                ->whereBetween('placed_at', [$from->utc(), $now->utc()])
                ->selectRaw('count(*) as orders, coalesce(sum(total), 0) as amount')
                ->first();

            return [$money((int) ($row?->getAttribute('amount') ?? 0)), (int) ($row?->getAttribute('orders') ?? 0)];
        };

        [$today, $todayCount] = $sales($now->startOfDay());
        [$week, $weekCount] = $sales($now->startOfWeek(CarbonImmutable::SATURDAY));
        [$month, $monthCount] = $sales($now->startOfMonth());

        $collected = (int) Order::query()
            ->where('payment_status', PaymentStatus::Paid)
            ->where('status', '!=', OrderStatus::Cancelled)
            ->whereBetween('paid_at', [$now->startOfMonth()->utc(), $now->utc()])
            ->sum('total');
        $uncollected = (int) Order::query()
            ->where('status', OrderStatus::Completed)
            ->where('payment_status', PaymentStatus::Unpaid)
            ->sum('total');

        return [
            Stat::make(__('admin.dashboard.sales_today'), $today)->description(__('admin.dashboard.sales_help', ['count' => $todayCount])),
            Stat::make(__('admin.dashboard.sales_week'), $week)->description(__('admin.dashboard.sales_help', ['count' => $weekCount])),
            Stat::make(__('admin.dashboard.sales_month'), $month)->description(__('admin.dashboard.sales_help', ['count' => $monthCount])),
            Stat::make(__('admin.dashboard.collected_month'), $money($collected))->description(__('admin.dashboard.collected_help'))->color('success'),
            Stat::make(__('admin.dashboard.uncollected'), $money($uncollected))->description(__('admin.dashboard.uncollected_help'))->color($uncollected > 0 ? 'warning' : 'gray'),
        ];
    }
}
