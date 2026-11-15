<?php

namespace App\Filament\Pages\Settings;

use App\Enums\AnnouncementColor;
use App\Filament\Support\Translatable;
use App\Rules\SafeLink;
use App\Settings\ContentSettings;
use BackedEnum;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;

/**
 * The announcement top bar (content.announcement).
 */
class ContentSettingsPage extends StoreSettingsPage
{
    protected static ?string $slug = 'settings/announcement';

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedMegaphone;

    protected static ?int $navigationSort = 80;

    protected static function group(): string
    {
        return 'content';
    }

    protected static function settingsClass(): string
    {
        return ContentSettings::class;
    }

    public function form(Schema $schema): Schema
    {
        return $schema->components([
            Section::make()->columnSpanFull()->schema([
                Toggle::make('announcement.active')->label(self::label('active'))->helperText(self::help('active'))->live(),
                Translatable::make(TextInput::make('announcement.text')
                    ->label(self::label('text'))
                    ->maxLength(140)
                    ->required(fn (Get $get): bool => (bool) $get('announcement.active'))),
                TextInput::make('announcement.link')->label(self::label('link'))->helperText(self::help('link'))
                    ->maxLength(500)->rule(new SafeLink),
                Select::make('announcement.color')->label(self::label('color'))->options(AnnouncementColor::class)->required(),
            ]),
        ]);
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    protected function mutateFormDataBeforeSave(array $data): array
    {
        $announcement = is_array($data['announcement'] ?? null) ? $data['announcement'] : [];
        $color = $announcement['color'] ?? AnnouncementColor::Navy->value;
        $text = is_array($announcement['text'] ?? null) ? $announcement['text'] : [];

        $data['announcement'] = [
            'active' => (bool) ($announcement['active'] ?? false),
            'text' => ['ar' => (string) ($text['ar'] ?? ''), 'en' => (string) ($text['en'] ?? '')],
            'link' => filled($announcement['link'] ?? null) ? (string) $announcement['link'] : null,
            'color' => $color instanceof AnnouncementColor ? $color->value : (string) $color,
        ];

        return $data;
    }
}
