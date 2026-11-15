<?php

namespace App\Filament\Pages;

use App\Actions\Admins\UpdateStaffRolePermissions;
use App\Domain\Auth\AdminPermission;
use App\Filament\Support\AdminNavigationGroup;
use App\Models\Admin;
use BackedEnum;
use Filament\Actions\Action;
use Filament\Facades\Filament;
use Filament\Forms\Components\CheckboxList;
use Filament\Notifications\Notification;
use Filament\Pages\Page;
use Filament\Schemas\Components\Actions;
use Filament\Schemas\Components\EmbeddedSchema;
use Filament\Schemas\Components\Form;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Illuminate\Support\Facades\Gate;
use Spatie\Permission\Models\Role;
use UnitEnum;

/**
 * Owner-only: the shared permissions of every staff account.
 *
 * @property-read Schema $form
 */
class StaffPermissions extends Page
{
    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedKey;

    protected static string|UnitEnum|null $navigationGroup = AdminNavigationGroup::Administration;

    protected static ?int $navigationSort = 20;

    /** @var array<string, mixed>|null */
    public ?array $data = [];

    public static function getNavigationLabel(): string
    {
        return __('admin.staff_role.title');
    }

    public function getTitle(): string
    {
        return __('admin.staff_role.title');
    }

    public static function canAccess(): bool
    {
        $actor = Filament::auth()->user();

        return $actor instanceof Admin
            && Gate::forUser($actor)->allows('viewAny', Role::class);
    }

    public function mount(): void
    {
        $this->form->fill([
            'permissions' => AdminPermission::staffRolePermissionNames(),
        ]);
    }

    public function form(Schema $schema): Schema
    {
        return $schema
            ->statePath('data')
            ->components([
                Section::make(__('admin.staff_role.permissions'))
                    ->description(__('admin.staff_role.help'))
                    ->schema([
                        CheckboxList::make('permissions')
                            ->hiddenLabel()
                            ->options(AdminPermission::options())
                            ->columns(2),
                    ]),
            ]);
    }

    public function content(Schema $schema): Schema
    {
        return $schema->components([
            Form::make([EmbeddedSchema::make('form')])
                ->id('form')
                ->livewireSubmitHandler('save')
                ->footer([
                    Actions::make([
                        Action::make('save')->label(__('filament-panels::resources/pages/edit-record.form.actions.save.label'))->submit('save'),
                    ]),
                ]),
        ]);
    }

    public function save(): void
    {
        $actor = Filament::auth()->user();
        abort_unless($actor instanceof Admin, 403);

        $state = $this->form->getState();
        $names = is_array($state['permissions'] ?? null) ? $state['permissions'] : [];

        app(UpdateStaffRolePermissions::class)($actor, array_values(array_filter(array_map(
            fn (mixed $name): ?AdminPermission => is_string($name) ? AdminPermission::tryFrom($name) : null,
            $names,
        ))));

        Notification::make()->success()->title(__('admin.common.saved'))->send();
    }
}
