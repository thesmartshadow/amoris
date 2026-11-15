<?php

namespace App\Actions\Settings;

use App\Domain\Auth\AdminPermission;
use App\Domain\Settings\SettingsActor;
use App\Models\Admin;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Spatie\LaravelSettings\Settings;

/**
 * Saves one settings group (settings.manage; the owner holds it). Runs in a transaction with the
 * actor set explicitly, so the settings_audits rows (AuditSettingsChanges) name who changed what.
 * spatie re-puts the cache entry on save, so readers see the new value at once.
 */
final class SaveSettings
{
    public function __construct(private SettingsActor $actor) {}

    /**
     * @param  class-string<Settings>  $settingsClass
     * @param  array<string, mixed>  $values
     */
    public function __invoke(Admin $actor, string $settingsClass, array $values): Settings
    {
        Gate::forUser($actor)->authorize(AdminPermission::SettingsManage->value);

        return $this->actor->as($actor, fn (): Settings => DB::transaction(function () use ($settingsClass, $values): Settings {
            $settings = app($settingsClass);
            $settings->fill($values);
            $settings->save();

            return $settings;
        }));
    }
}
