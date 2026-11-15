<?php

namespace App\Filament\Resources\Banners;

use App\Filament\Resources\Banners\Pages\ManageBanners;
use App\Filament\Support\AdminNavigationGroup;
use App\Filament\Support\ImageUpload;
use App\Filament\Support\Translatable;
use App\Models\Banner;
use App\Rules\SafeLink;
use BackedEnum;
use Filament\Actions\DeleteAction;
use Filament\Actions\EditAction;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Resources\Resource;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Columns\IconColumn;
use Filament\Tables\Columns\SpatieMediaLibraryImageColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use UnitEnum;

/**
 * Home banners (content.manage): desktop + mobile images, AR/EN text and a safe call-to-action link.
 */
class BannerResource extends Resource
{
    protected static ?string $model = Banner::class;

    /** Our labels are written as sentences (and Arabic has no case). */
    protected static bool $hasTitleCaseModelLabel = false;

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedPhoto;

    protected static string|UnitEnum|null $navigationGroup = AdminNavigationGroup::Content;

    protected static ?int $navigationSort = 20;

    public static function getModelLabel(): string
    {
        return __('admin.banners.label');
    }

    public static function getPluralModelLabel(): string
    {
        return __('admin.banners.plural');
    }

    public static function form(Schema $schema): Schema
    {
        return $schema->columns(2)->components([
            Translatable::make(TextInput::make('title')->label(__('admin.banners.title'))->maxLength(120))->columnSpanFull(),
            Translatable::make(TextInput::make('subtitle')->label(__('admin.banners.subtitle'))->maxLength(200))->columnSpanFull(),
            Translatable::make(TextInput::make('cta_label')->label(__('admin.banners.cta_label'))->maxLength(40)),
            TextInput::make('cta_url')->label(__('admin.banners.cta_url'))->helperText(__('admin.settings.content.link_help'))->maxLength(500)->rule(new SafeLink),
            ImageUpload::make('desktop', 'desktop')->label(__('admin.banners.desktop'))->required(),
            ImageUpload::make('mobile', 'mobile')->label(__('admin.banners.mobile')),
            Toggle::make('is_active')->label(__('admin.catalog.is_active'))->default(true),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->reorderable('sort')
            ->defaultSort('sort')
            ->columns([
                SpatieMediaLibraryImageColumn::make('desktop')->collection('desktop')->conversion('thumb')->label(__('admin.banners.desktop'))->height(48),
                TextColumn::make('title')->label(__('admin.banners.title'))->placeholder('—'),
                TextColumn::make('cta_url')->label(__('admin.banners.cta_url'))->placeholder('—'),
                IconColumn::make('is_active')->label(__('admin.catalog.is_active'))->boolean(),
            ])
            ->recordActions([
                EditAction::make(),
                DeleteAction::make(),
            ])
            ->toolbarActions([]);
    }

    public static function getPages(): array
    {
        return [
            'index' => ManageBanners::route('/'),
        ];
    }
}
