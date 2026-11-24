<?php

namespace App\Filament\Pages;

use App\Enums\AdminAuditAction;
use App\Filament\Support\AdminNavigationGroup;
use App\Models\Admin;
use App\Models\AdminAudit;
use BackedEnum;
use Filament\Facades\Filament;
use Filament\Pages\Page;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Concerns\InteractsWithTable;
use Filament\Tables\Contracts\HasTable;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Illuminate\Support\Facades\Gate;
use UnitEnum;

/**
 * P09 (P03 audit I1): who changed which admin account, and how — including authenticator set-up,
 * removal, recovery-code use and console resets. Owners only (AdminAuditPolicy); append-only.
 */
class AdminAuditLog extends Page implements HasTable
{
    use InteractsWithTable;

    protected static ?string $slug = 'admins/audit';

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedShieldCheck;

    protected static string|UnitEnum|null $navigationGroup = AdminNavigationGroup::Administration;

    protected static ?int $navigationSort = 30;

    protected string $view = 'filament.pages.table-page';

    public static function getNavigationLabel(): string
    {
        return __('admin.admin_audits.title');
    }

    public function getTitle(): string
    {
        return __('admin.admin_audits.title');
    }

    public static function canAccess(): bool
    {
        $admin = Filament::auth()->user();

        return $admin instanceof Admin && Gate::forUser($admin)->allows('viewAny', AdminAudit::class);
    }

    public function table(Table $table): Table
    {
        return $table
            ->query(AdminAudit::query()->with('actor'))
            ->defaultSort('id', 'desc')
            ->columns([
                TextColumn::make('created_at')->label(__('admin.common.created_at'))->dateTime('Y-m-d H:i', 'Asia/Baghdad'),
                TextColumn::make('actor.name')->label(__('admin.admin_audits.actor'))
                    ->placeholder(__('admin.admin_audits.console')),
                TextColumn::make('admin_email')->label(__('admin.admin_audits.admin'))
                    ->placeholder(__('admin.admin_audits.staff_role')),
                TextColumn::make('action')->label(__('admin.admin_audits.action'))->badge(),
                TextColumn::make('details')->label(__('admin.admin_audits.details'))
                    ->state(fn (AdminAudit $record): string => $record->details === null ? '—' : (string) json_encode($record->details, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES))
                    ->limit(80)->wrap(),
            ])
            ->filters([
                SelectFilter::make('action')->label(__('admin.admin_audits.action'))->options(AdminAuditAction::class),
            ]);
    }
}
