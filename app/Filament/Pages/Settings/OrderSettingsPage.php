<?php

namespace App\Filament\Pages\Settings;

use App\Domain\Orders\NewOrderRecipients;
use App\Enums\CancelPolicy;
use App\Settings\OrderSettings;
use BackedEnum;
use Filament\Forms\Components\Radio;
use Filament\Forms\Components\TagsInput;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Infolists\Components\TextEntry;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;

class OrderSettingsPage extends StoreSettingsPage
{
    protected static ?string $slug = 'settings/orders';

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedHashtag;

    protected static ?int $navigationSort = 30;

    protected static function group(): string
    {
        return 'orders';
    }

    protected static function settingsClass(): string
    {
        return OrderSettings::class;
    }

    public function form(Schema $schema): Schema
    {
        return $schema->components([
            Section::make(self::label('numbers'))->description(self::help('numbers'))->columns(3)->columnSpanFull()->schema([
                TextInput::make('number_prefix')->label(self::label('number_prefix'))->helperText(self::help('number_prefix'))
                    ->required()->regex('/^[A-Z]{1,6}$/')->maxLength(6),
                Toggle::make('include_year')->label(self::label('include_year')),
                TextInput::make('padding')->label(self::label('padding'))->helperText(self::help('padding'))
                    ->required()->integer()->minValue(4)->maxValue(10),
            ]),
            Section::make()->columnSpanFull()->schema([
                Radio::make('customer_cancel_until')
                    ->label(self::label('customer_cancel_until'))
                    ->helperText(self::help('customer_cancel_until'))
                    ->options(CancelPolicy::class)
                    ->required(),
                TagsInput::make('notification_emails')
                    ->label(self::label('notification_emails'))
                    ->helperText(self::help('notification_emails'))
                    ->placeholder('name@example.com')
                    ->nestedRecursiveRules(['email:rfc', 'max:254'])
                    ->rules(['array', 'max:10'])
                    ->live(),
                TextEntry::make('notification_fallback')
                    ->hiddenLabel()
                    ->state(fn (): string => self::label('notification_fallback').' '.implode('، ', NewOrderRecipients::activeOwnerEmails()))
                    ->color('warning')
                    ->visible(fn (Get $get): bool => blank($get('notification_emails'))),
                Toggle::make('send_customer_email')->label(self::label('send_customer_email'))->helperText(self::help('send_customer_email')),
            ]),
        ]);
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    protected function mutateFormDataBeforeSave(array $data): array
    {
        $emails = is_array($data['notification_emails'] ?? null) ? $data['notification_emails'] : [];
        $data['notification_emails'] = array_values(array_unique(array_map(fn (mixed $email): string => strtolower(trim((string) $email)), $emails)));

        return $data;
    }
}
