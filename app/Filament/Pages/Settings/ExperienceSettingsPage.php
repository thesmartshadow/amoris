<?php

namespace App\Filament\Pages\Settings;

use App\Enums\MotionLevel;
use App\Settings\ExperienceSettings;
use BackedEnum;
use Filament\Forms\Components\Radio;
use Filament\Forms\Components\Toggle;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;

class ExperienceSettingsPage extends StoreSettingsPage
{
    protected static ?string $slug = 'settings/experience';

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedSparkles;

    protected static ?int $navigationSort = 70;

    protected static function group(): string
    {
        return 'experience';
    }

    protected static function settingsClass(): string
    {
        return ExperienceSettings::class;
    }

    public function form(Schema $schema): Schema
    {
        return $schema->components([
            Section::make()->columnSpanFull()->schema([
                Toggle::make('enable_3d_hero')->label(self::label('enable_3d_hero'))->helperText(self::help('enable_3d_hero')),
                Toggle::make('enable_intro_animation')->label(self::label('enable_intro_animation'))->helperText(self::help('enable_intro_animation')),
                Radio::make('motion_level')->label(self::label('motion_level'))->helperText(self::help('motion_level'))->options(MotionLevel::class)->required()->inline(),
            ]),
        ]);
    }
}
