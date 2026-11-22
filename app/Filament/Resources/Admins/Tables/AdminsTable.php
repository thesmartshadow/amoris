<?php

namespace App\Filament\Resources\Admins\Tables;

use App\Enums\AdminRole;
use App\Models\Admin;
use Filament\Actions\EditAction;
use Filament\Tables\Columns\IconColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Filters\TernaryFilter;
use Filament\Tables\Table;

class AdminsTable
{
    public static function configure(Table $table): Table
    {
        return $table
            ->modifyQueryUsing(fn ($query) => $query->with(['roles.permissions', 'permissions']))
            ->columns([
                TextColumn::make('name')->label(__('admin.admins.name'))->searchable()->sortable(),
                TextColumn::make('email')->label(__('admin.admins.email'))->searchable(),
                TextColumn::make('role')->label(__('admin.admins.role'))->badge()
                    ->color(fn (AdminRole $state): string => $state === AdminRole::Owner ? 'primary' : 'gray'),
                IconColumn::make('is_active')->label(__('admin.common.active'))->boolean(),
                // P09: authenticator app enrolled (owners must; staff when required)
                IconColumn::make('mfa')->label(__('admin.admins.mfa'))->boolean()
                    ->state(fn (Admin $record): bool => $record->hasMultiFactor())
                    ->tooltip(fn (Admin $record): ?string => $record->mustUseMultiFactor() && ! $record->hasMultiFactor() ? (string) __('admin.admins.mfa_pending') : null),
                TextColumn::make('permissions_count')
                    ->label(__('admin.admins.permissions_count'))
                    ->state(fn (Admin $record): string => $record->role === AdminRole::Owner ? '—' : (string) $record->getAllPermissions()->count()),
            ])
            ->filters([
                SelectFilter::make('role')->label(__('admin.admins.role'))->options(AdminRole::class),
                TernaryFilter::make('is_active')->label(__('admin.common.active')),
            ])
            ->recordActions([
                EditAction::make(),
            ])
            ->toolbarActions([]);
    }
}
