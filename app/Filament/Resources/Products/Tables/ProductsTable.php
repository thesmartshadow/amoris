<?php

namespace App\Filament\Resources\Products\Tables;

use App\Actions\Catalog\BulkUpdateProducts;
use App\Enums\Gender;
use App\Filament\Support\Panel;
use App\Models\Brand;
use App\Models\Product;
use App\Settings\CommerceSettings;
use Filament\Actions\BulkAction;
use Filament\Actions\BulkActionGroup;
use Filament\Actions\EditAction;
use Filament\Actions\ViewAction;
use Filament\Forms\Components\Select;
use Filament\Notifications\Notification;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Columns\IconColumn;
use Filament\Tables\Columns\SpatieMediaLibraryImageColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\Filter;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Filters\TernaryFilter;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;

class ProductsTable
{
    public static function configure(Table $table): Table
    {
        return $table
            ->defaultSort('updated_at', 'desc')
            ->modifyQueryUsing(fn (Builder $query) => $query->with('brand')->withCount('variants'))
            ->columns([
                SpatieMediaLibraryImageColumn::make('gallery')->collection('gallery')->conversion('thumb')->limit(1)->label('')->height(48),
                TextColumn::make('name')
                    ->label(__('admin.catalog.name'))
                    ->searchable(query: fn (Builder $query, string $search): Builder => $query->where(
                        fn (Builder $query) => $query->whereRaw("name->>'ar' ilike ?", ['%'.$search.'%'])
                            ->orWhereRaw("name->>'en' ilike ?", ['%'.$search.'%'])
                            ->orWhere('slug', 'ilike', '%'.$search.'%'),
                    ))
                    ->description(fn (Product $record): string => (string) $record->brand->getTranslation('name', app()->getLocale())),
                TextColumn::make('gender')->label(__('admin.products.gender'))->badge(),
                TextColumn::make('price_from')->label(__('admin.products.price_from'))->numeric()->sortable(),
                IconColumn::make('in_stock')->label(__('admin.products.in_stock'))->boolean(),
                TextColumn::make('variants_count')->label(__('admin.products.variants_count')),
                IconColumn::make('is_active')->label(__('admin.products.is_active'))->boolean(),
                IconColumn::make('is_featured')->label(__('admin.products.is_featured'))->boolean()->toggleable(isToggledHiddenByDefault: true),
                IconColumn::make('is_bestseller')->label(__('admin.products.is_bestseller'))->boolean()->toggleable(isToggledHiddenByDefault: true),
                TextColumn::make('updated_at')->label(__('admin.common.updated_at'))->since()->sortable()->toggleable(isToggledHiddenByDefault: true),
            ])
            ->filters([
                SelectFilter::make('brand_id')
                    ->label(__('admin.products.brand'))
                    ->relationship('brand', 'slug')
                    ->getOptionLabelFromRecordUsing(fn (Brand $brand): string => (string) $brand->getTranslation('name', app()->getLocale())),
                SelectFilter::make('gender')->label(__('admin.products.gender'))->options(Gender::class),
                TernaryFilter::make('is_active')->label(__('admin.products.is_active')),
                TernaryFilter::make('in_stock')->label(__('admin.products.in_stock')),
                Filter::make('low_stock')
                    ->label(__('admin.products.filters.low_stock'))
                    ->query(fn (Builder $query): Builder => $query->whereHas(
                        'variants',
                        fn (Builder $query) => $query->where('is_active', true)->where('stock', '<=', app(CommerceSettings::class)->low_stock_threshold),
                    )),
            ])
            ->recordActions([
                ViewAction::make(),
                EditAction::make(),
            ])
            ->toolbarActions([
                BulkActionGroup::make([
                    BulkAction::make('show')
                        ->label(__('admin.products.bulk.show'))
                        ->icon(Heroicon::OutlinedEye)
                        ->authorizeIndividualRecords('update')
                        ->action(fn (Collection $records) => self::done(app(BulkUpdateProducts::class)->setActive(Panel::admin(), self::products($records), true))),
                    BulkAction::make('hide')
                        ->label(__('admin.products.bulk.hide'))
                        ->icon(Heroicon::OutlinedEyeSlash)
                        ->authorizeIndividualRecords('update')
                        ->action(fn (Collection $records) => self::done(app(BulkUpdateProducts::class)->setActive(Panel::admin(), self::products($records), false))),
                    BulkAction::make('changeBrand')
                        ->label(__('admin.products.bulk.change_brand'))
                        ->icon(Heroicon::OutlinedTag)
                        ->authorizeIndividualRecords('update')
                        ->schema([
                            Select::make('brand_id')
                                ->label(__('admin.products.brand'))
                                ->options(fn (): array => Brand::query()->orderBy('sort')->get()->mapWithKeys(fn (Brand $brand): array => [$brand->id => (string) $brand->getTranslation('name', app()->getLocale())])->all())
                                ->required(),
                        ])
                        ->action(fn (Collection $records, array $data) => self::done(app(BulkUpdateProducts::class)->changeBrand(Panel::admin(), self::products($records), Brand::query()->whereKey($data['brand_id'])->firstOrFail()))),
                ]),
            ]);
    }

    /**
     * @param  Collection<int, Model>  $records
     * @return list<Product>
     */
    private static function products(Collection $records): array
    {
        return array_values($records->filter(fn (Model $record): bool => $record instanceof Product)->all());
    }

    private static function done(int $count): void
    {
        Notification::make()->success()->title(__('admin.common.saved').' ('.$count.')')->send();
    }
}
