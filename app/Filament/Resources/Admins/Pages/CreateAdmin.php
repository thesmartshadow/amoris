<?php

namespace App\Filament\Resources\Admins\Pages;

use App\Actions\Admins\CreateAdmin as CreateAdminAction;
use App\Filament\Resources\Admins\AdminResource;
use App\Models\Admin;
use Filament\Facades\Filament;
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
        $actor = Filament::auth()->user();
        abort_unless($actor instanceof Admin, 403);

        return app(CreateAdminAction::class)(
            $actor,
            ['name' => (string) $data['name'], 'email' => (string) $data['email'], 'password' => (string) $data['password']],
            EditAdmin::permissionsFrom($data),
        );
    }
}
