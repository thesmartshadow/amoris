<?php

namespace App\Filament\Resources\Admins\Schemas;

use App\Domain\Auth\AdminPermission;
use App\Enums\AdminRole;
use App\Filament\Support\Panel;
use App\Models\Admin;
use Filament\Forms\Components\CheckboxList;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Infolists\Components\TextEntry;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rules\Password;

class AdminForm
{
    public static function configure(Schema $schema): Schema
    {
        return $schema->components([
            Section::make()
                ->columns(2)
                ->schema([
                    TextInput::make('name')
                        ->label(__('admin.admins.name'))
                        ->required()
                        ->maxLength(255),
                    TextInput::make('email')
                        ->label(__('admin.admins.email'))
                        ->email()
                        ->required()
                        ->maxLength(255)
                        ->unique(Admin::class, 'email', ignoreRecord: true)
                        ->disabled(fn (?Admin $record): bool => $record !== null && Gate::forUser(Panel::admin())->denies('changeCredentials', $record)),
                    TextInput::make('password')
                        ->label(__('admin.admins.password'))
                        ->password()
                        ->revealable()
                        ->autocomplete('new-password')
                        ->rule(Password::default())
                        ->required(fn (string $operation): bool => $operation === 'create')
                        ->helperText(fn (string $operation): ?string => $operation === 'edit' ? (string) __('admin.admins.password_help_edit') : null)
                        ->dehydrated(fn (?string $state): bool => filled($state))
                        ->visible(fn (?Admin $record): bool => $record === null || Gate::forUser(Panel::admin())->allows('changeCredentials', $record)),
                    Toggle::make('is_active')
                        ->label(__('admin.admins.is_active'))
                        ->helperText(__('admin.admins.is_active_help'))
                        ->visibleOn('edit'),
                    // P09: owners always need an authenticator app; for staff it is the owner's call
                    // (P10a: on by default for new staff; only an owner sees the switch)
                    Toggle::make('mfa_required')
                        ->label(__('admin.admins.mfa_required'))
                        ->helperText(__('admin.admins.mfa_required_help'))
                        ->default(true)
                        ->visible(fn (?Admin $record): bool => $record === null
                            ? Panel::admin()->role === AdminRole::Owner
                            : Gate::forUser(Panel::admin())->allows('requireMfa', $record)),
                    Select::make('role')
                        ->label(__('admin.admins.role'))
                        ->helperText(__('admin.admins.role_help'))
                        ->options(AdminRole::class)
                        ->required()
                        ->visible(fn (?Admin $record): bool => $record !== null && Gate::forUser(Panel::admin())->allows('changeRole', $record)),
                ]),
            Section::make(__('admin.admins.extra_permissions'))
                ->description(__('admin.admins.extra_permissions_help'))
                ->visible(fn (?Admin $record): bool => $record === null || $record->role === AdminRole::Staff)
                ->schema([
                    TextEntry::make('staff_role_permissions')
                        ->label(__('admin.admins.staff_role_permissions'))
                        ->state(fn (): string => implode('، ', array_map(
                            fn (string $name): string => AdminPermission::from($name)->label(),
                            AdminPermission::staffRolePermissionNames(),
                        ))),
                    CheckboxList::make('extra_permissions')
                        ->hiddenLabel()
                        ->options(fn (): array => array_diff_key(AdminPermission::options(), array_flip(AdminPermission::staffRolePermissionNames())))
                        ->disableOptionWhen(fn (string $value): bool => ! Panel::admin()->holds(AdminPermission::from($value)))
                        ->columns(2),
                ]),
        ]);
    }
}
