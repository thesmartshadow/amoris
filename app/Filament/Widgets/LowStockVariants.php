<?php

namespace App\Filament\Widgets;

use App\Domain\Auth\AdminPermission;
use App\Filament\Resources\Products\ProductResource;
use App\Models\Admin;
use App\Models\ProductVariant;
use App\Settings\CommerceSettings;
use Filament\Facades\Filament;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Filament\Widgets\TableWidget;

/**
 * Active sizes at or below the low-stock threshold (commerce.low_stock_threshold), lowest first.
 */
class LowStockVariants extends TableWidget
{
    protected static ?int $sort = 4;

    protected int|string|array $columnSpan = 'full';

    public static function canView(): bool
    {
        $admin = Filament::auth()->user();

        return $admin instanceof Admin && ($admin->holds(AdminPermission::ProductsView) || $admin->holds(AdminPermission::StockUpdate));
    }

    public function table(Table $table): Table
    {
        $threshold = app(CommerceSettings::class)->low_stock_threshold;

        return $table
            ->heading(__('admin.dashboard.low_stock', ['threshold' => $threshold]))
            ->query(ProductVariant::query()
                ->with('product')
                ->where('is_active', true)
                ->where('stock', '<=', $threshold)
                ->whereHas('product', fn ($query) => $query->where('is_active', true))
                ->orderBy('stock')
                ->orderBy('id'))
            ->defaultPaginationPageOption(10)
            ->recordUrl(fn (ProductVariant $record): string => ProductResource::getUrl('view', ['record' => $record->product_id]))
            ->columns([
                TextColumn::make('product.name')->label(__('admin.dashboard.product')),
                TextColumn::make('size_ml')->label(__('admin.variants.size_ml'))->suffix(' '.__('admin.units.ml')),
                TextColumn::make('sku')->label(__('admin.variants.sku')),
                TextColumn::make('stock')->label(__('admin.variants.stock'))->badge()
                    ->color(fn (int $state): string => $state === 0 ? 'danger' : 'warning'),
            ]);
    }
}
