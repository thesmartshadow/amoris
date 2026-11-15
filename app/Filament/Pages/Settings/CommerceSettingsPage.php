<?php

namespace App\Filament\Pages\Settings;

use App\Enums\StockDeductionMode;
use App\Settings\CommerceSettings;
use BackedEnum;
use Filament\Forms\Components\Radio;
use Filament\Forms\Components\TextInput;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;

class CommerceSettingsPage extends StoreSettingsPage
{
    protected static ?string $slug = 'settings/commerce';

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedCube;

    protected static ?int $navigationSort = 10;

    protected static function group(): string
    {
        return 'commerce';
    }

    protected static function settingsClass(): string
    {
        return CommerceSettings::class;
    }

    public function form(Schema $schema): Schema
    {
        return $schema->components([
            Section::make()->columnSpanFull()->schema([
                Radio::make('stock_deduction')
                    ->label(self::label('stock_deduction'))
                    ->helperText(self::help('stock_deduction'))
                    ->options(StockDeductionMode::class)
                    ->descriptions([
                        StockDeductionMode::OnPlace->value => self::label('stock_on_place'),
                        StockDeductionMode::OnConfirm->value => self::label('stock_on_confirm'),
                    ])
                    ->required(),
                TextInput::make('max_qty_per_line')->label(self::label('max_qty_per_line'))->helperText(self::help('max_qty_per_line'))
                    ->required()->integer()->minValue(1)->maxValue(99),
                TextInput::make('low_stock_threshold')->label(self::label('low_stock_threshold'))->helperText(self::help('low_stock_threshold'))
                    ->required()->integer()->minValue(0)->maxValue(1000),
            ]),
        ]);
    }
}
