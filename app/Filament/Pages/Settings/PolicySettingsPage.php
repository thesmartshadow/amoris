<?php

namespace App\Filament\Pages\Settings;

use App\Filament\Support\Translatable;
use App\Settings\PolicySettings;
use BackedEnum;
use Filament\Forms\Components\Textarea;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;

/**
 * Policy pages text (plain text with paragraphs; a page stays hidden until it has text).
 */
class PolicySettingsPage extends StoreSettingsPage
{
    public const array POLICIES = ['exchange', 'returns', 'cancellation', 'privacy', 'terms'];

    protected static ?string $slug = 'settings/policies';

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedDocumentText;

    protected static ?int $navigationSort = 90;

    protected static function group(): string
    {
        return 'policies';
    }

    protected static function settingsClass(): string
    {
        return PolicySettings::class;
    }

    public function form(Schema $schema): Schema
    {
        return $schema->components(array_map(
            fn (string $policy): Section => Section::make(self::label($policy))->collapsible()->columnSpanFull()->schema([
                Translatable::make(Textarea::make($policy)->hiddenLabel()->rows(8)->maxLength(20000)),
            ]),
            self::POLICIES,
        ));
    }
}
