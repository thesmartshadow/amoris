<?php

namespace App\Filament\Pages\Auth;

use App\Domain\Auth\AdminAuditLog;
use App\Enums\AdminAuditAction;
use App\Models\Admin;
use Filament\Auth\Pages\EditProfile as BaseEditProfile;
use Illuminate\Database\Eloquent\Model;
use SensitiveParameter;

/**
 * The signed-in admin edits only their own name, email and password (current password required for
 * email/password changes — Filament's default). Role, activity and permissions are never on this
 * page: an owner cannot demote or deactivate themselves (AdminPolicy + ActiveOwnerGuard).
 */
class EditProfile extends BaseEditProfile
{
    /**
     * @param  array<string, mixed>  $data
     */
    protected function handleRecordUpdate(Model $record, #[SensitiveParameter] array $data): Model
    {
        $data = array_intersect_key($data, array_flip(['name', 'email', 'password']));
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
}
