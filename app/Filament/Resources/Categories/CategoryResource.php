<?php

namespace App\Filament\Resources\Categories;

use App\Filament\Resources\Categories\Pages\ManageCategories;
use App\Filament\Support\AdminNavigationGroup;
use App\Filament\Support\Translatable;
use App\Models\Category;
use BackedEnum;
use Filament\Actions\DeleteAction;
use Filament\Actions\EditAction;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Resources\Resource;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Columns\IconColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use UnitEnum;

/**
 * Categories (catalog.manage), one level of nesting.
 */
class CategoryResource extends Resource
{
    protected static ?string $model = Category::class;

    /** Our labels are written as sentences (and Arabic has no case). */
    protected static bool $hasTitleCaseModelLabel = false;

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedSquares2x2;

    protected static string|UnitEnum|null $navigationGroup = AdminNavigationGroup::Catalog;

    protected static ?int $navigationSort = 30;

    public static function getModelLabel(): string
    {
        return __('admin.categories.label');
    }

    public static function getPluralModelLabel(): string
    {
        return __('admin.categories.plural');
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
                ->unique(Category::class, 'slug', ignoreRecord: true),
            Select::make('parent_id')
                ->label(__('admin.categories.parent'))
                ->relationship('parent', 'slug', fn (Builder $query, ?Category $record) => $query->whereNull('parent_id')->when($record, fn (Builder $query) => $query->whereKeyNot($record?->id)))
                ->getOptionLabelFromRecordUsing(fn (Category $category): string => (string) $category->getTranslation('name', app()->getLocale()))
                // searched by what the picker shows (the Arabic/English name), not only the slug
                ->searchable(['name->ar', 'name->en', 'slug'])
                ->preload(),
            Toggle::make('is_active')->label(__('admin.catalog.is_active'))->default(true),
            TextInput::make('sort')->label(__('admin.catalog.sort'))->integer()->minValue(-100000)->maxValue(100000)->default(0),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->defaultSort('sort')
            ->columns([
                TextColumn::make('name')->label(__('admin.catalog.name'))->searchable(),
                TextColumn::make('parent.name')->label(__('admin.categories.parent')),
                TextColumn::make('slug')->label(__('admin.catalog.slug'))->toggleable(isToggledHiddenByDefault: true),
                IconColumn::make('is_active')->label(__('admin.catalog.is_active'))->boolean(),
                TextColumn::make('sort')->label(__('admin.catalog.sort'))->sortable(),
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
            'index' => ManageCategories::route('/'),
        ];
    }
}
