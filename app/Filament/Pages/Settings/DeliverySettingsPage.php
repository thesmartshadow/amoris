<?php

namespace App\Filament\Pages\Settings;

use App\Enums\DeliveryFeeMode;
use App\Filament\Support\Translatable;
use App\Settings\DeliverySettings;
use BackedEnum;
use Filament\Forms\Components\Radio;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;

class DeliverySettingsPage extends StoreSettingsPage
{
    protected static ?string $slug = 'settings/delivery';

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedTruck;

    protected static ?int $navigationSort = 20;

    protected static function group(): string
    {
        return 'delivery';
    }

    protected static function settingsClass(): string
    {
        return DeliverySettings::class;
    }

    public function form(Schema $schema): Schema
    {
        return $schema->components([
            Section::make()->columnSpanFull()->schema([
                Radio::make('fee_mode')
                    ->label(self::label('fee_mode'))
                    ->helperText(self::help('fee_mode'))
                    ->options(DeliveryFeeMode::class)
                    ->descriptions([
                        DeliveryFeeMode::PerGovernorate->value => self::label('mode_per_governorate'),
                        DeliveryFeeMode::Flat->value => self::label('mode_flat'),
                        DeliveryFeeMode::OnCall->value => self::label('mode_on_call'),
                    ])
                    ->live()
                    ->required(),
                TextInput::make('flat_fee')
                    ->label(self::label('flat_fee'))
                    ->helperText(self::help('flat_fee'))
                    ->integer()
                    ->minValue(0)
                    ->maxValue(1_000_000)
                    ->suffix(__('admin.money.iqd'))
                    ->required(fn (Get $get): bool => in_array($get('fee_mode'), [DeliveryFeeMode::Flat, DeliveryFeeMode::Flat->value], true)),
                Translatable::make(Textarea::make('checkout_note')->label(self::label('checkout_note'))->helperText(self::help('checkout_note'))->rows(2)->maxLength(300)),
            ]),
        ]);
    }
}
