<?php

namespace App\Filament\Resources\Governorates;

use App\Filament\Resources\Governorates\Pages\ManageGovernorates;
use App\Filament\Support\AdminNavigationGroup;
use App\Filament\Support\Translatable;
use App\Models\Governorate;
use BackedEnum;
use Filament\Actions\EditAction;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Resources\Resource;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Columns\IconColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use UnitEnum;

/**
 * Governorates and their delivery fees (governorates.manage). Null fee = agreed by phone. The 19
 * governorates are seeded; addresses restrict deletion, so they are deactivated, never deleted.
 */
class GovernorateResource extends Resource
{
    protected static ?string $model = Governorate::class;

    /** Our labels are written as sentences (and Arabic has no case). */
    protected static bool $hasTitleCaseModelLabel = false;

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedMapPin;

    protected static string|UnitEnum|null $navigationGroup = AdminNavigationGroup::Orders;

    protected static ?int $navigationSort = 30;

    public static function getModelLabel(): string
    {
        return __('admin.governorates.label');
    }

    public static function getPluralModelLabel(): string
    {
        return __('admin.governorates.plural');
    }

    public static function form(Schema $schema): Schema
    {
        return $schema->columns(2)->components([
            Translatable::make(TextInput::make('name')->label(__('admin.catalog.name'))->required()->maxLength(80))->columnSpanFull(),
            TextInput::make('delivery_fee')
                ->label(__('admin.governorates.delivery_fee'))
                ->helperText(__('admin.governorates.delivery_fee_help'))
                ->integer()
                ->minValue(0)
                ->maxValue(1_000_000),
            Toggle::make('is_active')->label(__('admin.governorates.is_active')),
            TextInput::make('sort')->label(__('admin.catalog.sort'))->integer()->minValue(-1000)->maxValue(1000),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->defaultSort('sort')
            ->paginated(false)
            ->columns([
                TextColumn::make('name')->label(__('admin.catalog.name')),
                TextColumn::make('delivery_fee')->label(__('admin.governorates.delivery_fee'))->numeric()->placeholder(__('admin.orders.fee_unknown')),
                IconColumn::make('is_active')->label(__('admin.governorates.is_active'))->boolean(),
                TextColumn::make('sort')->label(__('admin.catalog.sort')),
            ])
            ->recordActions([
                EditAction::make(),
            ])
            ->toolbarActions([]);
    }

    public static function getPages(): array
    {
        return [
            'index' => ManageGovernorates::route('/'),
        ];
    }
}
