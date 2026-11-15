<?php

namespace App\Filament\Widgets;

use App\Domain\Auth\AdminPermission;
use App\Enums\OrderStatus;
use App\Filament\Resources\Orders\OrderResource;
use App\Models\Admin;
use App\Models\Order;
use Filament\Facades\Filament;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Filament\Widgets\TableWidget;

/**
 * Ten newest orders (orders.view). Totals are shown only with dashboard.finance.
 */
class LatestOrders extends TableWidget
{
    protected static ?int $sort = 3;

    protected int|string|array $columnSpan = 'full';

    public static function canView(): bool
    {
        $admin = Filament::auth()->user();

        return $admin instanceof Admin && $admin->holds(AdminPermission::OrdersView);
    }

    public function table(Table $table): Table
    {
        $admin = Filament::auth()->user();
        $finance = $admin instanceof Admin && $admin->holds(AdminPermission::DashboardFinance);

        return $table
            ->heading(__('admin.dashboard.latest_orders'))
            ->query(Order::query()->latest('placed_at')->limit(10))
            ->paginated(false)
            ->recordUrl(fn (Order $record): string => OrderResource::getUrl('view', ['record' => $record]))
            ->columns([
                TextColumn::make('number')->label(__('admin.orders.number')),
                TextColumn::make('placed_at')->label(__('admin.orders.placed_at'))->dateTime('Y-m-d H:i', 'Asia/Baghdad'),
                TextColumn::make('customer_name')->label(__('admin.orders.customer')),
                TextColumn::make('total')->label(__('admin.orders.total'))->numeric()->visible($finance),
                TextColumn::make('status')->label(__('admin.orders.status'))->badge()->color(fn (OrderStatus $state): string => OrderResource::statusColor($state)),
                TextColumn::make('payment_status')->label(__('admin.orders.payment_status'))->badge(),
            ]);
    }
}
