<?php

namespace App\Filament\Resources\Products\Schemas;

use App\Enums\Concentration;
use App\Enums\Gender;
use App\Filament\Support\ImageUpload;
use App\Filament\Support\Translatable;
use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use Filament\Forms\Components\Field;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TagsInput;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Infolists\Components\TextEntry;
use Filament\Schemas\Components\Component;
use Filament\Schemas\Components\Grid;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Tabs;
use Filament\Schemas\Components\Tabs\Tab;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Components\Utilities\Set;
use Filament\Schemas\Schema;
use Illuminate\Support\Number;
use Illuminate\Support\Str;

class ProductForm
{
    public static function configure(Schema $schema): Schema
    {
        return $schema->columns(1)->components([
            Tabs::make('product')
                ->persistTabInQueryString()
                ->tabs([
                    Tab::make(__('admin.products.tabs.main'))->schema([
                        Grid::make(2)->schema([
                            Translatable::make(
                                TextInput::make('name')
                                    ->label(__('admin.catalog.name'))
                                    ->required()
                                    ->maxLength(160),
                                fn (Field $field, string $locale): Field => $locale === 'en'
                                    ? $field->live(onBlur: true)->afterStateUpdated(function (Get $get, Set $set, ?string $state, string $operation): void {
                                        if ($operation === 'create' && blank($get('slug'))) {
                                            $set('slug', Str::slug((string) $state));
                                        }
                                    })
                                    : $field,
                            )->columnSpanFull(),
                            TextInput::make('slug')
                                ->label(__('admin.catalog.slug'))
                                ->helperText(__('admin.catalog.slug_help'))
                                ->required()
                                ->maxLength(160)
                                ->regex('/^[a-z0-9]+(-[a-z0-9]+)*$/')
                                ->unique(Product::class, 'slug', ignoreRecord: true),
                            Select::make('brand_id')
                                ->label(__('admin.products.brand'))
                                ->relationship('brand', 'slug')
                                ->getOptionLabelFromRecordUsing(fn (Brand $brand): string => (string) $brand->getTranslation('name', app()->getLocale()))
                                // searched by what the picker shows (the Arabic/English name), not only the slug
                                ->searchable(['name->ar', 'name->en', 'slug'])
                                ->preload()
                                ->required(),
                            Select::make('gender')->label(__('admin.products.gender'))->options(Gender::class)->required(),
                            Select::make('concentration')->label(__('admin.products.concentration'))->options(Concentration::class)->required(),
                            Select::make('categories')
                                ->label(__('admin.products.categories'))
                                ->relationship('categories', 'slug')
                                ->getOptionLabelFromRecordUsing(fn (Category $category): string => (string) $category->getTranslation('name', app()->getLocale()))
                                ->multiple()
                                ->preload()
                                ->columnSpanFull(),
                            Translatable::make(Textarea::make('description')
                                ->label(__('admin.products.description'))
                                ->rows(5)
                                ->maxLength(5000))
                                ->columnSpanFull(),
                        ]),
                        Section::make()
                            ->visibleOn('edit')
                            ->columns(3)
                            ->schema([
                                TextEntry::make('price_from')
                                    ->label(__('admin.products.price_from'))
                                    ->state(fn (?Product $record): string => $record?->price_from === null ? '—' : Number::format($record->price_from).' '.__('admin.money.iqd')),
                                TextEntry::make('in_stock')
                                    ->label(__('admin.products.in_stock'))
                                    ->state(fn (?Product $record): string => $record?->in_stock ? __('admin.common.yes') : __('admin.common.no')),
                                TextEntry::make('published_at')
                                    ->label(__('admin.products.published_at'))
                                    ->state(fn (?Product $record): string => $record?->published_at?->timezone('Asia/Baghdad')->format('Y-m-d H:i') ?? '—'),
                            ]),
                    ]),
                    Tab::make(__('admin.products.tabs.scent'))->schema([
                        Translatable::make(TextInput::make('fragrance_family')
                            ->label(__('admin.products.fragrance_family'))
                            ->maxLength(120)),
                        ...array_map(
                            fn (string $tier): Component => Translatable::make(TagsInput::make("notes_{$tier}")
                                ->label(__("admin.products.notes_{$tier}"))
                                ->helperText(__('admin.products.notes_help'))
                                ->reorderable()
                                ->nestedRecursiveRules(['string', 'max:60'])
                                ->rules(['array', 'max:20'])),
                            Product::NOTE_TIERS,
                        ),
                    ]),
                    Tab::make(__('admin.products.tabs.images'))->schema([
                        ImageUpload::make('gallery', 'gallery')
                            ->label(__('admin.products.gallery'))
                            ->helperText(__('admin.products.gallery_help').' '.__('admin.catalog.image_help'))
                            ->multiple()
                            ->reorderable()
                            ->maxFiles(12)
                            ->panelLayout('grid'),
                        ImageUpload::make('render', 'render')->label(__('admin.products.render')),
                    ]),
                    Tab::make(__('admin.products.tabs.flags'))->columns(2)->schema([
                        Toggle::make('is_active')->label(__('admin.products.is_active'))->helperText(__('admin.products.is_active_help'))->columnSpanFull(),
                        Toggle::make('is_exclusive')->label(__('admin.products.is_exclusive')),
                        Toggle::make('is_featured')->label(__('admin.products.is_featured')),
                        Toggle::make('is_bestseller')->label(__('admin.products.is_bestseller')),
                        Toggle::make('is_new')->label(__('admin.products.is_new')),
                    ]),
                    Tab::make(__('admin.products.tabs.seo'))->schema([
                        Translatable::make(TextInput::make('seo_title')->label(__('admin.products.seo_title'))->maxLength(70)),
                        Translatable::make(Textarea::make('seo_description')->label(__('admin.products.seo_description'))->rows(3)->maxLength(160)),
                    ]),
                ]),
        ]);
    }
}
