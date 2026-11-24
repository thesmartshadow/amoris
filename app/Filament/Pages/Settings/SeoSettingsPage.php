<?php

namespace App\Filament\Pages\Settings;

use App\Actions\Settings\StoreShareImage;
use App\Filament\Support\Translatable;
use App\Settings\SeoSettings;
use BackedEnum;
use Filament\Forms\Components\FileUpload;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Livewire\Features\SupportFileUploads\TemporaryUploadedFile;

class SeoSettingsPage extends StoreSettingsPage
{
    protected static ?string $slug = 'settings/seo';

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedMagnifyingGlass;

    protected static ?int $navigationSort = 100;

    protected static function group(): string
    {
        return 'seo';
    }

    protected static function settingsClass(): string
    {
        return SeoSettings::class;
    }

    public function form(Schema $schema): Schema
    {
        return $schema->components([
            Section::make()->columnSpanFull()->schema([
                Translatable::make(TextInput::make('default_title')->label(self::label('default_title'))->helperText(self::help('default_title'))->maxLength(70)),
                Translatable::make(Textarea::make('default_description')->label(self::label('default_description'))->helperText(self::help('default_description'))->rows(3)->maxLength(160)),
                FileUpload::make('og_image_path')
                    ->label(self::label('og_image'))
                    ->helperText(self::help('og_image'))
                    ->disk('public')
                    ->directory('seo')
                    ->visibility('public')
                    // Only files uploaded through this field, never a posted path (P03 audit F3).
                    ->preventFilePathTampering()
                    ->image()
                    ->acceptedFileTypes(['image/jpeg', 'image/png', 'image/webp'])
                    ->maxSize(5 * 1024)
                    ->rule('dimensions:max_width=4000,max_height=4000')
                    // P09 (audit S11): re-encoded to a 1200×630 JPEG, metadata dropped, never the original
                    ->saveUploadedFileUsing(fn (TemporaryUploadedFile $file): string => app(StoreShareImage::class)($file)),
            ]),
        ]);
    }
}
