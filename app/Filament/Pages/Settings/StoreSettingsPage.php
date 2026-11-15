<?php

namespace App\Filament\Pages\Settings;

use App\Actions\Settings\SaveSettings;
use App\Domain\Auth\AdminPermission;
use App\Filament\Support\AdminNavigationGroup;
use App\Filament\Support\Panel;
use App\Models\Admin;
use Filament\Facades\Filament;
use Filament\Pages\SettingsPage;
use Filament\Support\Exceptions\Halt;
use Spatie\LaravelSettings\Settings;
use UnitEnum;

/**
 * Base of the 11 store-settings pages (DOMAIN.md §9): settings.manage only (the owner holds it),
 * saved through the SaveSettings Action (transaction + explicit actor for the audit), never by the
 * plugin's own `$settings->save()`.
 */
abstract class StoreSettingsPage extends SettingsPage
{
    protected static string|UnitEnum|null $navigationGroup = AdminNavigationGroup::Settings;

    /** Translation key below `admin.settings.` for this page's title and fields. */
    abstract protected static function group(): string;

    /**
     * @return class-string<Settings>
     */
    abstract protected static function settingsClass(): string;

    public static function getSettings(): string
    {
        return static::settingsClass();
    }

    public static function getNavigationLabel(): string
    {
        return __('admin.settings.'.static::group().'.title');
    }

    public function getTitle(): string
    {
        return __('admin.settings.'.static::group().'.title');
    }

    public function getSubheading(): ?string
    {
        $key = 'admin.settings.'.static::group().'.intro';

        $text = (string) __($key);

        return $text === $key ? null : $text;
    }

    public static function canAccess(): bool
    {
        $admin = Filament::auth()->user();

        return $admin instanceof Admin && $admin->holds(AdminPermission::SettingsManage);
    }

    protected static function label(string $field): string
    {
        return __('admin.settings.'.static::group().'.'.$field);
    }

    protected static function help(string $field): string
    {
        return __('admin.settings.'.static::group().'.'.$field.'_help');
    }

    public function save(): void
    {
        try {
            $this->callHook('beforeValidate');
            $data = $this->form->getState();
            $this->callHook('afterValidate');

            $data = $this->mutateFormDataBeforeSave($data);

            $this->callHook('beforeSave');
            app(SaveSettings::class)(Panel::admin(), static::settingsClass(), $data);
            $this->callHook('afterSave');
        } catch (Halt) {
            return;
        }

        $this->rememberData();
        $this->getSavedNotification()?->send();
    }
}
