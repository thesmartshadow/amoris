<?php

namespace App\Filament\Pages\Auth;

use App\Actions\Admins\SignOutAdminEverywhere;
use App\Domain\Auth\AdminAuditLog;
use App\Enums\AdminAuditAction;
use App\Models\Admin;
use Filament\Actions\Action;
use Filament\Auth\Pages\EditProfile as BaseEditProfile;
use Filament\Forms\Components\TextInput;
use Filament\Notifications\Notification;
use Filament\Schemas\Components\Component;
use Illuminate\Database\Eloquent\Model;
use SensitiveParameter;

/**
 * The signed-in admin edits only their own name, email and password (current password required for
 * email/password changes — Filament's default). Role, activity and permissions are never on this
 * page: an owner cannot demote or deactivate themselves (AdminPolicy + ActiveOwnerGuard).
 * P10a: the own email changes only on an account that already has an authenticator app — the
 * authenticator set-up code goes to that address, so a password alone must not be able to move it.
 */
class EditProfile extends BaseEditProfile
{
    protected function getEmailFormComponent(): Component
    {
        $component = parent::getEmailFormComponent();

        if ($component instanceof TextInput && ! $this->ownAdmin()?->hasMultiFactor()) {
            $component->disabled()->helperText(__('admin.admins.email_locked'));
        }

        return $component;
    }

    /**
     * @return array<Action>
     */
    protected function getHeaderActions(): array
    {
        return [
            Action::make('signOutOtherDevices')
                ->label(__('admin.admins.sign_out_everywhere_self'))
                ->modalDescription(__('admin.admins.sign_out_everywhere_help'))
                ->color('gray')
                ->requiresConfirmation()
                ->action(function (): void {
                    $admin = $this->ownAdmin();

                    if ($admin !== null) {
                        app(SignOutAdminEverywhere::class)($admin, $admin);
                        Notification::make()->title(__('admin.admins.sign_out_everywhere_done'))->success()->send();
                    }
                }),
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    protected function handleRecordUpdate(Model $record, #[SensitiveParameter] array $data): Model
    {
        $allowed = $record instanceof Admin && $record->hasMultiFactor() ? ['name', 'email', 'password'] : ['name', 'password'];
        $data = array_intersect_key($data, array_flip($allowed));
        $fields = array_keys(array_filter([
            'name' => array_key_exists('name', $data) && $data['name'] !== $record->getAttribute('name'),
            'email' => array_key_exists('email', $data) && $data['email'] !== $record->getAttribute('email'),
            'password' => filled($data['password'] ?? null),
        ]));

        $record = parent::handleRecordUpdate($record, $data);

        // P09 (audit S13): self-service changes are in the account log too (names only, no values)
        if ($fields !== [] && $record instanceof Admin) {
            app(AdminAuditLog::class)->record($record, $record, AdminAuditAction::ProfileUpdated, ['fields' => $fields]);
        }

        return $record;
    }

    private function ownAdmin(): ?Admin
    {
        $user = $this->getUser();

        return $user instanceof Admin ? $user : null;
    }
}
