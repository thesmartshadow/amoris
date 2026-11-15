<?php

namespace App\Filament\Pages\Auth;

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
        return parent::handleRecordUpdate($record, array_intersect_key($data, array_flip(['name', 'email', 'password'])));
    }
}
