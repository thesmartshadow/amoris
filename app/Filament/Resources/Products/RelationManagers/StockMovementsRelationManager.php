<?php

namespace App\Filament\Resources\Products\RelationManagers;

use App\Enums\StockMovementReason;
use App\Models\Product;
use App\Models\ProductVariant;
use Filament\Resources\RelationManagers\RelationManager;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/**
 * Append-only stock log of every size of the product (StockMovementPolicy: read only), filterable
 * per size and reason.
 */
class StockMovementsRelationManager extends RelationManager
{
    protected static string $relationship = 'stockMovements';

    public static function getTitle(Model $ownerRecord, string $pageClass): string
    {
        return __('admin.stock.history');
    }

    public function isReadOnly(): bool
    {
        return true;
    }

    public function table(Table $table): Table
    {
        return $table
            ->defaultSort('id', 'desc')
            ->modifyQueryUsing(fn (Builder $query) => $query->with(['admin', 'order']))
            ->columns([
                TextColumn::make('created_at')->label(__('admin.common.created_at'))->dateTime('Y-m-d H:i', 'Asia/Baghdad'),
                TextColumn::make('sku')->label(__('admin.stock.variant')),
                TextColumn::make('delta')
                    ->label(__('admin.stock.delta'))
                    ->formatStateUsing(fn (int $state): string => ($state > 0 ? '+' : '').$state)
                    ->color(fn (int $state): string => $state > 0 ? 'success' : 'danger'),
                TextColumn::make('stock_after')->label(__('admin.stock.stock_after')),
                TextColumn::make('reason')->label(__('admin.stock.reason'))->badge(),
                TextColumn::make('order.number')->label(__('admin.stock.order'))->placeholder('—'),
                TextColumn::make('admin.name')->label(__('admin.stock.admin'))->placeholder('—'),
                TextColumn::make('note')->label(__('admin.stock.note'))->limit(40)->placeholder('—'),
            ])
            ->filters([
                SelectFilter::make('variant_id')
                    ->label(__('admin.stock.variant'))
                    ->options(function (): array {
                        $product = $this->getOwnerRecord();

                        return $product instanceof Product
                            ? ProductVariant::query()->where('product_id', $product->id)->orderBy('size_ml')->pluck('sku', 'id')->all()
                            : [];
                    }),
                SelectFilter::make('reason')->label(__('admin.stock.reason'))->options(StockMovementReason::class),
            ]);
    }
}
