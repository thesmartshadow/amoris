<?php

namespace App\Filament\Pages\Settings;

use App\Filament\Support\AdminNavigationGroup;
use App\Models\Admin;
use App\Models\SettingsAudit;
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
 * Who changed which store setting, when, old → new (append-only; SettingsAuditPolicy).
 */
class SettingsAuditLog extends Page implements HasTable
{
    use InteractsWithTable;

    protected static ?string $slug = 'settings/audit';

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedClipboardDocumentList;

    protected static string|UnitEnum|null $navigationGroup = AdminNavigationGroup::Settings;

    protected static ?int $navigationSort = 200;

    protected string $view = 'filament.pages.table-page';

    public static function getNavigationLabel(): string
    {
        return __('admin.settings.audit.title');
    }

    public function getTitle(): string
    {
        return __('admin.settings.audit.title');
    }

    public static function canAccess(): bool
    {
        $admin = Filament::auth()->user();

        return $admin instanceof Admin && Gate::forUser($admin)->allows('viewAny', SettingsAudit::class);
    }

    public function table(Table $table): Table
    {
        return $table
            ->query(SettingsAudit::query()->with('admin'))
            ->defaultSort('id', 'desc')
            ->columns([
                TextColumn::make('created_at')->label(__('admin.common.created_at'))->dateTime('Y-m-d H:i', 'Asia/Baghdad'),
                TextColumn::make('admin.name')->label(__('admin.settings.audit.admin'))->placeholder('—'),
                TextColumn::make('group')->label(__('admin.settings.audit.group'))
                    ->formatStateUsing(fn (string $state): string => __('admin.settings.'.$state.'.title')),
                TextColumn::make('name')->label(__('admin.settings.audit.key')),
                TextColumn::make('old_value')->label(__('admin.settings.audit.old'))->state(fn (SettingsAudit $record): string => self::show($record->old_value))->limit(60)->wrap(),
                TextColumn::make('new_value')->label(__('admin.settings.audit.new'))->state(fn (SettingsAudit $record): string => self::show($record->new_value))->limit(60)->wrap(),
            ])
            ->filters([
                SelectFilter::make('group')->label(__('admin.settings.audit.group'))->options(fn (): array => SettingsAudit::query()->distinct()->orderBy('group')->pluck('group', 'group')->all()),
            ]);
    }

    private static function show(mixed $value): string
    {
        return match (true) {
            $value === null => '—',
            is_bool($value) => $value ? __('admin.common.yes') : __('admin.common.no'),
            is_scalar($value) => (string) $value,
            default => (string) json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        };
    }
}
