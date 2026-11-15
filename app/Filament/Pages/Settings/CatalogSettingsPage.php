<?php

namespace App\Filament\Pages\Settings;

use App\Settings\CatalogSettings;
use BackedEnum;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;

class CatalogSettingsPage extends StoreSettingsPage
{
    protected static ?string $slug = 'settings/catalog';

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedQueueList;

    protected static ?int $navigationSort = 50;

    protected static function group(): string
    {
        return 'catalog';
    }

    protected static function settingsClass(): string
    {
        return CatalogSettings::class;
    }

    public function form(Schema $schema): Schema
    {
        return $schema->components([
            Section::make()->columnSpanFull()->schema([
                Toggle::make('show_out_of_stock')->label(self::label('show_out_of_stock'))->helperText(self::help('show_out_of_stock'))->live(),
                Toggle::make('out_of_stock_last')->label(self::label('out_of_stock_last'))->helperText(self::help('out_of_stock_last'))
                    ->visible(fn (Get $get): bool => (bool) $get('show_out_of_stock')),
                TextInput::make('similar_products_count')->label(self::label('similar_products_count'))->helperText(self::help('similar_products_count'))
                    ->required()->integer()->minValue(0)->maxValue(24),
            ]),
        ]);
    }
}
