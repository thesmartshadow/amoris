<?php

namespace App\Filament\Resources\Admins\Pages;

use App\Actions\Admins\CreateAdmin as CreateAdminAction;
use App\Filament\Resources\Admins\AdminResource;
use App\Filament\Support\Panel;
use Filament\Resources\Pages\CreateRecord;
use Illuminate\Database\Eloquent\Model;

class CreateAdmin extends CreateRecord
{
    protected static string $resource = AdminResource::class;

    /**
     * @param  array<string, mixed>  $data
     */
    protected function handleRecordCreation(array $data): Model
    {
        return app(CreateAdminAction::class)(
            Panel::admin(),
            ['name' => (string) $data['name'], 'email' => (string) $data['email'], 'password' => (string) $data['password']],
            EditAdmin::permissionsFrom($data),
            // P10a: on unless an owner switched it off on the form
            (bool) ($data['mfa_required'] ?? true),
        );
    }
}
