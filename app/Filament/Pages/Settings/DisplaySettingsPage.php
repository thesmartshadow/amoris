<?php

namespace App\Filament\Pages\Settings;

use App\Enums\ArabicDigits;
use App\Enums\Locale;
use App\Filament\Support\Translatable;
use App\Settings\DisplaySettings;
use BackedEnum;
use Filament\Forms\Components\Radio;
use Filament\Forms\Components\TextInput;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;

class DisplaySettingsPage extends StoreSettingsPage
{
    protected static ?string $slug = 'settings/display';

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedLanguage;

    protected static ?int $navigationSort = 60;

    protected static function group(): string
    {
        return 'display';
    }

    protected static function settingsClass(): string
    {
        return DisplaySettings::class;
    }

    public function form(Schema $schema): Schema
    {
        return $schema->components([
            Section::make()->columnSpanFull()->schema([
                Radio::make('default_locale')->label(self::label('default_locale'))->helperText(self::help('default_locale'))->options(Locale::class)->required()->inline(),
                Radio::make('arabic_digits')->label(self::label('arabic_digits'))->helperText(self::help('arabic_digits'))->options(ArabicDigits::class)->required(),
                Translatable::make(TextInput::make('currency_label')->label(self::label('currency_label'))->helperText(self::help('currency_label'))->required()->maxLength(10)),
            ]),
        ]);
    }
}
