<?php

namespace App\Filament\Resources\Customers;

use App\Filament\Resources\Customers\Pages\ListCustomers;
use App\Filament\Resources\Customers\Pages\ViewCustomer;
use App\Filament\Resources\Customers\RelationManagers\AddressesRelationManager;
use App\Filament\Resources\Customers\RelationManagers\OrdersRelationManager;
use App\Filament\Support\AdminNavigationGroup;
use App\Models\User;
use BackedEnum;
use Filament\Actions\ViewAction;
use Filament\Infolists\Components\TextEntry;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use UnitEnum;

/**
 * Customers, read-only (customers.view): their details, orders and addresses. The panel never edits
 * or deletes a customer's own account or addresses (UserPolicy / AddressPolicy).
 */
class CustomerResource extends Resource
{
    protected static ?string $model = User::class;

    /** Our labels are written as sentences (and Arabic has no case). */
    protected static bool $hasTitleCaseModelLabel = false;

    protected static ?string $slug = 'customers';

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedUsers;

    protected static string|UnitEnum|null $navigationGroup = AdminNavigationGroup::Customers;

    protected static ?string $recordTitleAttribute = 'name';

    public static function getModelLabel(): string
    {
        return __('admin.customers.label');
    }

    public static function getPluralModelLabel(): string
    {
        return __('admin.customers.plural');
    }

    public static function infolist(Schema $schema): Schema
    {
        return $schema->components([
            Section::make()->columns(4)->schema([
                TextEntry::make('name')->label(__('admin.customers.name')),
                TextEntry::make('email')->label(__('admin.customers.email'))->copyable(),
                TextEntry::make('phone')->label(__('admin.customers.phone'))->placeholder('—'),
                TextEntry::make('created_at')->label(__('admin.customers.joined'))->date('Y-m-d', 'Asia/Baghdad'),
            ]),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->defaultSort('created_at', 'desc')
            ->modifyQueryUsing(fn ($query) => $query->withCount('orders'))
            ->columns([
                TextColumn::make('name')->label(__('admin.customers.name'))->searchable(),
                TextColumn::make('email')->label(__('admin.customers.email'))->searchable(),
                TextColumn::make('phone')->label(__('admin.customers.phone'))->searchable()->placeholder('—'),
                TextColumn::make('orders_count')->label(__('admin.customers.orders_count'))->sortable(),
                TextColumn::make('created_at')->label(__('admin.customers.joined'))->date('Y-m-d', 'Asia/Baghdad')->sortable(),
            ])
            ->recordActions([
                ViewAction::make(),
            ])
            ->toolbarActions([]);
    }

    public static function getRelations(): array
    {
        return [
            OrdersRelationManager::class,
            AddressesRelationManager::class,
        ];
    }

    public static function getPages(): array
    {
        return [
            'index' => ListCustomers::route('/'),
            'view' => ViewCustomer::route('/{record}'),
        ];
    }
}
