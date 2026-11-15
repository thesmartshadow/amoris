<?php

namespace App\Filament\Resources\HomeSections;

use App\Actions\Content\SaveHomeSection;
use App\Enums\Gender;
use App\Enums\HeroVariant;
use App\Enums\HomeSectionType;
use App\Enums\IntroMode;
use App\Filament\Resources\HomeSections\Pages\CreateHomeSection;
use App\Filament\Resources\HomeSections\Pages\EditHomeSection;
use App\Filament\Resources\HomeSections\Pages\ListHomeSections;
use App\Filament\Support\AdminNavigationGroup;
use App\Filament\Support\Translatable;
use App\Models\HomeSection;
use App\Models\Product;
use BackedEnum;
use Closure;
use Filament\Actions\DeleteAction;
use Filament\Actions\EditAction;
use Filament\Forms\Components\CheckboxList;
use Filament\Forms\Components\Repeater;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Columns\IconColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use UnitEnum;

/**
 * Home page blocks (content.manage): spec §3 sections and the three AMORIS Night scenes. Drag rows
 * to reorder; visibility, titles, type settings and hand-picked products (in order) per section.
 */
class HomeSectionResource extends Resource
{
    protected static ?string $model = HomeSection::class;

    /** Our labels are written as sentences (and Arabic has no case). */
    protected static bool $hasTitleCaseModelLabel = false;

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedHome;

    protected static string|UnitEnum|null $navigationGroup = AdminNavigationGroup::Content;

    protected static ?int $navigationSort = 10;

    public static function getModelLabel(): string
    {
        return __('admin.home.label');
    }

    public static function getPluralModelLabel(): string
    {
        return __('admin.home.plural');
    }

    public static function form(Schema $schema): Schema
    {
        $type = fn (Get $get, ?HomeSection $record): ?HomeSectionType => $record !== null
            ? $record->type
            : (($value = $get('type')) instanceof HomeSectionType ? $value : HomeSectionType::tryFrom((string) $value));

        return $schema->columns(2)->components([
            Section::make()->columns(2)->columnSpanFull()->schema([
                Select::make('type')
                    ->label(__('admin.home.type'))
                    ->options(HomeSectionType::class)
                    ->required()
                    ->live()
                    ->disabledOn('edit')
                    ->dehydrated(fn (string $operation): bool => $operation === 'create')
                    ->helperText(__('admin.home.type_help')),
                Toggle::make('is_visible')->label(__('admin.home.is_visible'))->default(true),
                Translatable::make(TextInput::make('title')->label(__('admin.home.title'))->maxLength(120))->columnSpanFull(),
                Translatable::make(TextInput::make('subtitle')->label(__('admin.home.subtitle'))->maxLength(200))->columnSpanFull(),
            ]),
            Section::make(__('admin.home.hero'))
                ->columns(2)
                ->columnSpanFull()
                ->visible(fn (Get $get, ?HomeSection $record): bool => $type($get, $record) === HomeSectionType::Hero)
                ->schema([
                    Select::make('settings.variant')->label(__('admin.home.variant'))->options(HeroVariant::class)->default(HeroVariant::Night->value)->required()->live(),
                    Select::make('settings.intro')
                        ->label(__('admin.home.intro'))
                        ->helperText(__('admin.home.intro_help'))
                        ->options(IntroMode::class)
                        ->default(IntroMode::Full->value)
                        ->required()
                        ->visible(fn (Get $get): bool => in_array($get('settings.variant'), [HeroVariant::Night, HeroVariant::Night->value], true)),
                ]),
            Section::make(__('admin.home.story'))
                ->columns(2)
                ->columnSpanFull()
                ->visible(fn (Get $get, ?HomeSection $record): bool => $type($get, $record) === HomeSectionType::NightStory)
                ->schema([
                    CheckboxList::make('settings.chapters')
                        ->label(__('admin.home.chapters'))
                        ->helperText(__('admin.home.chapters_help'))
                        ->options(collect(SaveHomeSection::STORY_CHAPTERS)->mapWithKeys(fn (string $chapter): array => [$chapter => __('admin.home.chapter.'.$chapter)])->all())
                        ->default(SaveHomeSection::STORY_CHAPTERS)
                        ->required()
                        ->columnSpanFull(),
                    self::productSelect('settings.story_products.men', __('admin.home.story_men'), fn (Builder $query) => $query->where('gender', Gender::Men)),
                    self::productSelect('settings.story_products.women', __('admin.home.story_women'), fn (Builder $query) => $query->where('gender', Gender::Women)),
                ]),
            Section::make(__('admin.home.products'))
                ->description(fn (Get $get, ?HomeSection $record): string => $type($get, $record) === HomeSectionType::NightCollection
                    ? __('admin.home.products_house_help')
                    : __('admin.home.products_help'))
                ->columnSpanFull()
                ->visible(fn (Get $get, ?HomeSection $record): bool => $type($get, $record)?->takesPickedProducts() ?? false)
                ->schema([
                    Repeater::make('product_ids')
                        ->hiddenLabel()
                        ->simple(self::productSelect('product_id', __('admin.home.product'), fn (Builder $query, Get $get) => $query)->required()->distinct())
                        ->reorderable()
                        ->maxItems(fn (Get $get, ?HomeSection $record): int => $type($get, $record) === HomeSectionType::NightCollection ? 2 : SaveHomeSection::MAX_PICKS)
                        ->defaultItems(0)
                        ->addActionLabel(__('admin.home.add_product')),
                ]),
        ]);
    }

    /**
     * @param  Closure(Builder<Product>, Get): mixed  $scope
     */
    private static function productSelect(string $name, string $label, Closure $scope): Select
    {
        return Select::make($name)
            ->label($label)
            ->searchable()
            ->getSearchResultsUsing(fn (string $search, Get $get): array => Product::query()
                ->where(fn (Builder $query) => $scope($query, $get))
                ->where(fn (Builder $query) => $query->whereRaw("name->>'ar' ilike ?", ['%'.$search.'%'])->orWhereRaw("name->>'en' ilike ?", ['%'.$search.'%'])->orWhere('slug', 'ilike', '%'.$search.'%'))
                ->limit(30)
                ->get()
                ->mapWithKeys(fn (Product $product): array => [$product->id => self::productLabel($product)])
                ->all())
            ->getOptionLabelUsing(fn (mixed $value): ?string => ($product = Product::query()->find($value)) instanceof Product ? self::productLabel($product) : null);
    }

    public static function productLabel(Product $product): string
    {
        return (string) $product->getTranslation('name', app()->getLocale()).($product->is_active ? '' : ' ('.__('admin.home.hidden').')');
    }

    public static function table(Table $table): Table
    {
        return $table
            ->reorderable('sort')
            ->defaultSort('sort')
            ->paginated(false)
            ->modifyQueryUsing(fn (Builder $query) => $query->withCount('products'))
            ->columns([
                TextColumn::make('sort')->label('#'),
                TextColumn::make('type')->label(__('admin.home.type'))->badge()
                    ->color(fn (HomeSectionType $state): string => $state->isScene() ? 'primary' : 'gray'),
                TextColumn::make('title')->label(__('admin.home.title'))->placeholder('—'),
                TextColumn::make('products_count')->label(__('admin.home.products')),
                IconColumn::make('is_visible')->label(__('admin.home.is_visible'))->boolean(),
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
            'index' => ListHomeSections::route('/'),
            'create' => CreateHomeSection::route('/create'),
            'edit' => EditHomeSection::route('/{record}/edit'),
        ];
    }
}
