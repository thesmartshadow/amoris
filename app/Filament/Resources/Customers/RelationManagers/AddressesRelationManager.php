<?php

namespace App\Filament\Resources\Customers\RelationManagers;

use Filament\Resources\RelationManagers\RelationManager;
use Filament\Tables\Columns\IconColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Model;

/**
 * The customer's own address book, read-only: the panel never acts on a customer's addresses.
 */
class AddressesRelationManager extends RelationManager
{
    protected static string $relationship = 'addresses';

    public static function getTitle(Model $ownerRecord, string $pageClass): string
    {
        return __('admin.customers.addresses');
    }

    public function isReadOnly(): bool
    {
        return true;
    }

    public function table(Table $table): Table
    {
        return $table
            ->modifyQueryUsing(fn ($query) => $query->with('governorate'))
            ->columns([
                TextColumn::make('recipient_name')->label(__('admin.orders.recipient')),
                TextColumn::make('phone')->label(__('admin.orders.phone'))->extraAttributes(['dir' => 'ltr']),
                TextColumn::make('governorate.name')->label(__('admin.orders.governorate')),
                TextColumn::make('area')->label(__('admin.orders.area')),
                TextColumn::make('address_line')->label(__('admin.orders.address'))->wrap(),
                IconColumn::make('is_default')->label(__('admin.customers.default_address'))->boolean(),
            ])
            ->recordActions([])
            ->headerActions([])
            ->toolbarActions([]);
    }
}
