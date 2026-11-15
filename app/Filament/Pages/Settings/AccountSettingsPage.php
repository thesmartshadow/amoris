<?php

namespace App\Filament\Pages\Settings;

use App\Settings\AccountSettings;
use BackedEnum;
use Filament\Forms\Components\Toggle;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;

class AccountSettingsPage extends StoreSettingsPage
{
    protected static ?string $slug = 'settings/accounts';

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedUserCircle;

    protected static ?int $navigationSort = 40;

    protected static function group(): string
    {
        return 'accounts';
    }

    protected static function settingsClass(): string
    {
        return AccountSettings::class;
    }

    public function form(Schema $schema): Schema
    {
        return $schema->components([
            Section::make()->columnSpanFull()->schema([
                Toggle::make('require_verified_email')->label(self::label('require_verified_email'))->helperText(self::help('require_verified_email')),
            ]),
        ]);
    }
}
