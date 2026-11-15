<?php

namespace App\Filament\Pages\Settings;

use App\Domain\Phone\IraqiPhone;
use App\Filament\Support\Translatable;
use App\Rules\SafeLink;
use App\Settings\StoreSettings;
use BackedEnum;
use Filament\Forms\Components\TagsInput;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;

/**
 * Store name, contact, address, socials and opening hours (footer, contact page, JSON-LD).
 */
class StoreInfoSettingsPage extends StoreSettingsPage
{
    /** Social networks the storefront knows how to show (DOMAIN §9 store.socials). */
    public const array SOCIALS = ['instagram', 'facebook', 'tiktok', 'whatsapp', 'telegram', 'snapchat'];

    protected static ?string $slug = 'settings/store';

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedBuildingStorefront;

    protected static ?int $navigationSort = 5;

    protected static function group(): string
    {
        return 'store';
    }

    protected static function settingsClass(): string
    {
        return StoreSettings::class;
    }

    public function form(Schema $schema): Schema
    {
        return $schema->components([
            Section::make()->columnSpanFull()->schema([
                Translatable::make(TextInput::make('name')->label(self::label('name'))->required()->maxLength(80)),
                TagsInput::make('phones')->label(self::label('phones'))->helperText(self::help('phones'))
                    ->placeholder('07XXXXXXXXX')
                    ->nestedRecursiveRules(['regex:'.IraqiPhone::PATTERN])
                    ->rules(['array', 'max:5']),
                Translatable::make(Textarea::make('address')->label(self::label('address'))->rows(2)->maxLength(300)),
                TextInput::make('map_url')->label(self::label('map_url'))->helperText(self::help('map_url'))->maxLength(500)->rule(new SafeLink(httpsOnly: true)),
                Translatable::make(Textarea::make('opening_hours')->label(self::label('opening_hours'))->rows(2)->maxLength(300)),
            ]),
            Section::make(self::label('socials'))->description(self::help('socials'))->columns(2)->columnSpanFull()->schema(array_map(
                fn (string $network): TextInput => TextInput::make("socials.{$network}")
                    ->label(self::label('social_'.$network))
                    ->placeholder('https://')
                    ->maxLength(500)
                    ->rule(new SafeLink(httpsOnly: true)),
                self::SOCIALS,
            )),
        ]);
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    protected function mutateFormDataBeforeSave(array $data): array
    {
        $socials = is_array($data['socials'] ?? null) ? $data['socials'] : [];
        $data['socials'] = array_filter(
            array_intersect_key($socials, array_flip(self::SOCIALS)),
            fn (mixed $url): bool => is_string($url) && $url !== '',
        );
        $data['phones'] = array_values(array_unique(array_map('strval', is_array($data['phones'] ?? null) ? $data['phones'] : [])));

        return $data;
    }
}
