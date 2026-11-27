<?php

namespace App\Filament\Resources\Admins\Pages;

use App\Actions\Admins\ChangeAdminRole;
use App\Actions\Admins\DeleteAdmin;
use App\Actions\Admins\SetAdminMfaRequirement;
use App\Actions\Admins\SignOutAdminEverywhere;
use App\Actions\Admins\UpdateAdmin;
use App\Domain\Auth\AdminPermission;
use App\Domain\Auth\Exceptions\LastActiveOwner;
use App\Enums\AdminRole;
use App\Filament\Resources\Admins\AdminResource;
use App\Filament\Support\Panel;
use App\Models\Admin;
use Filament\Actions\Action;
use Filament\Actions\DeleteAction;
use Filament\Notifications\Notification;
use Filament\Resources\Pages\EditRecord;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class EditAdmin extends EditRecord
{
    protected static string $resource = AdminResource::class;

    /**
     * @param  array<string, mixed>  $data
     * @return list<AdminPermission>
     */
    public static function permissionsFrom(array $data): array
    {
        $names = is_array($data['extra_permissions'] ?? null) ? $data['extra_permissions'] : [];

        return array_values(array_filter(array_map(
            fn (mixed $name): ?AdminPermission => is_string($name) ? AdminPermission::tryFrom($name) : null,
            $names,
        )));
    }

    /**
     * Direct permissions the staff role also grants: not in the form, never revoked by saving it
     * (they were granted to this person; the role may drop them again later).
     *
     * @return list<AdminPermission>
     */
    private static function keptRolePermissions(Admin $record): array
    {
        $kept = array_intersect($record->getDirectPermissions()->pluck('name')->all(), AdminPermission::staffRolePermissionNames());

        return array_values(array_filter(array_map(
            fn (mixed $name): ?AdminPermission => is_string($name) ? AdminPermission::tryFrom($name) : null,
            $kept,
        )));
    }

    protected function getHeaderActions(): array
    {
        return [
            // P10a: the owner ends every session and remembered device of this account
            Action::make('signOutEverywhere')
                ->label(__('admin.admins.sign_out_everywhere'))
                ->modalDescription(__('admin.admins.sign_out_everywhere_help'))
                ->color('gray')
                ->requiresConfirmation()
                ->visible(fn (Admin $record): bool => Gate::forUser(Panel::admin())->allows('signOutEverywhere', $record))
                ->action(function (Admin $record): void {
                    app(SignOutAdminEverywhere::class)(Panel::admin(), $record);
                    Notification::make()->title(__('admin.admins.sign_out_everywhere_done'))->success()->send();
                }),
            DeleteAction::make()
                ->using(function (Admin $record): bool {
                    app(DeleteAdmin::class)(Panel::admin(), $record);

                    return true;
                }),
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    protected function mutateFormDataBeforeFill(array $data): array
    {
        $record = $this->getRecord();

        if ($record instanceof Admin) {
            // only the extras the form offers: a direct permission the staff role now includes too
            // is not shown (it is kept on save, see handleRecordUpdate)
            $data['extra_permissions'] = array_values(array_diff(
                $record->getDirectPermissions()->pluck('name')->all(),
                AdminPermission::staffRolePermissionNames(),
            ));
        }

        unset($data['password']);

        return $data;
    }

    /**
     * @param  array<string, mixed>  $data
     */
    protected function handleRecordUpdate(Model $record, array $data): Model
    {
        if (! $record instanceof Admin) {
            abort(404);
        }

        $actor = Panel::admin();

        try {
            $attributes = array_intersect_key($data, array_flip(['name', 'email', 'password', 'is_active']));
            $permissions = $record->role === AdminRole::Staff && array_key_exists('extra_permissions', $data)
                ? [...self::permissionsFrom($data), ...self::keptRolePermissions($record)]
                : null;

            $role = isset($data['role']) ? AdminRole::tryFrom((string) ($data['role'] instanceof AdminRole ? $data['role']->value : $data['role'])) : null;

            // One transaction: a refused role change never leaves the other edits half-saved.
            $mfaRequired = array_key_exists('mfa_required', $data) ? (bool) $data['mfa_required'] : null;

            DB::transaction(function () use ($actor, $record, $attributes, $permissions, $role, $mfaRequired): void {
                app(UpdateAdmin::class)($actor, $record, $attributes, $permissions);

                if ($mfaRequired !== null && Gate::forUser($actor)->allows('requireMfa', $record)) {
                    app(SetAdminMfaRequirement::class)($actor, $record, $mfaRequired);
                }

                if ($role !== null && $role !== $record->role && Gate::forUser($actor)->allows('changeRole', $record)) {
                    app(ChangeAdminRole::class)($actor, $record, $role);
                }
            });
        } catch (LastActiveOwner) {
            throw ValidationException::withMessages(['data.is_active' => __('admin.admins.last_owner')]);
        }

        return $record;
    }
}
