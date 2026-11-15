<?php

namespace App\Filament\Resources\Customers\RelationManagers;

use App\Enums\OrderStatus;
use App\Filament\Resources\Orders\OrderResource;
use App\Models\Order;
use Filament\Actions\ViewAction;
use Filament\Resources\RelationManagers\RelationManager;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Model;

class OrdersRelationManager extends RelationManager
{
    protected static string $relationship = 'orders';

    public static function getTitle(Model $ownerRecord, string $pageClass): string
    {
        return __('admin.orders.plural');
    }

    public function table(Table $table): Table
    {
        return $table
            ->defaultSort('placed_at', 'desc')
            ->columns([
                TextColumn::make('number')->label(__('admin.orders.number')),
                TextColumn::make('placed_at')->label(__('admin.orders.placed_at'))->dateTime('Y-m-d H:i', 'Asia/Baghdad'),
                TextColumn::make('total')->label(__('admin.orders.total'))->numeric(),
                TextColumn::make('status')->label(__('admin.orders.status'))->badge()->color(fn (OrderStatus $state): string => OrderResource::statusColor($state)),
                TextColumn::make('payment_status')->label(__('admin.orders.payment_status'))->badge(),
            ])
            ->recordActions([
                ViewAction::make()->url(fn (Order $record): string => OrderResource::getUrl('view', ['record' => $record])),
            ]);
    }
}
