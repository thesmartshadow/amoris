<?php

namespace App\Filament\Resources\Brands;

use App\Filament\Resources\Brands\Pages\ManageBrands;
use App\Filament\Support\AdminNavigationGroup;
use App\Filament\Support\ImageUpload;
use App\Filament\Support\Translatable;
use App\Models\Brand;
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
use Filament\Tables\Filters\TernaryFilter;
use Filament\Tables\Table;
use UnitEnum;

/**
 * Brands (catalog.manage). A brand with products is hidden, never deleted (BrandPolicy).
 */
class BrandResource extends Resource
{
    protected static ?string $model = Brand::class;

    /** Our labels are written as sentences (and Arabic has no case). */
    protected static bool $hasTitleCaseModelLabel = false;

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedTag;

    protected static string|UnitEnum|null $navigationGroup = AdminNavigationGroup::Catalog;

    protected static ?int $navigationSort = 20;

    public static function getModelLabel(): string
    {
        return __('admin.brands.label');
    }

    public static function getPluralModelLabel(): string
    {
        return __('admin.brands.plural');
    }

    public static function form(Schema $schema): Schema
    {
        return $schema->columns(2)->components([
            Translatable::make(TextInput::make('name')
                ->label(__('admin.catalog.name'))
                ->required()
                ->maxLength(120)),
            TextInput::make('slug')
                ->label(__('admin.catalog.slug'))
                ->helperText(__('admin.catalog.slug_help'))
                ->required()
                ->maxLength(120)
                ->regex('/^[a-z0-9]+(-[a-z0-9]+)*$/')
                ->unique(Brand::class, 'slug', ignoreRecord: true),
            Toggle::make('is_house')->label(__('admin.brands.is_house'))->helperText(__('admin.brands.is_house_help')),
            Toggle::make('is_active')->label(__('admin.catalog.is_active'))->default(true),
            TextInput::make('sort')->label(__('admin.catalog.sort'))->integer()->minValue(-100000)->maxValue(100000)->default(0),
            ImageUpload::make('logo', 'logo')->label(__('admin.catalog.logo'))->columnSpanFull(),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->defaultSort('sort')
            ->columns([
                SpatieMediaLibraryImageColumn::make('logo')->collection('logo')->conversion('thumb')->label(__('admin.catalog.logo'))->height(32),
                TextColumn::make('name')->label(__('admin.catalog.name'))->searchable(),
                TextColumn::make('slug')->label(__('admin.catalog.slug'))->toggleable(isToggledHiddenByDefault: true),
                IconColumn::make('is_house')->label(__('admin.brands.is_house'))->boolean(),
                IconColumn::make('is_active')->label(__('admin.catalog.is_active'))->boolean(),
                TextColumn::make('products_count')->counts('products')->label(__('admin.brands.products_count')),
                TextColumn::make('sort')->label(__('admin.catalog.sort'))->sortable(),
            ])
            ->filters([
                TernaryFilter::make('is_active')->label(__('admin.catalog.is_active')),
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
            'index' => ManageBrands::route('/'),
        ];
    }
}
