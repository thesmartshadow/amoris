<?php

namespace App\Filament\Resources\Products\RelationManagers;

use App\Actions\Catalog\AdjustStock;
use App\Actions\Catalog\CreateVariant;
use App\Actions\Catalog\DeleteVariant;
use App\Actions\Catalog\UpdateVariant;
use App\Domain\Catalog\Exceptions\InsufficientStock;
use App\Enums\StockMovementReason;
use App\Filament\Support\Panel;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\StockMovement;
use App\Settings\CommerceSettings;
use Filament\Actions\Action;
use Filament\Actions\ActionGroup;
use Filament\Actions\CreateAction;
use Filament\Actions\DeleteAction;
use Filament\Actions\EditAction;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Notifications\Notification;
use Filament\Resources\RelationManagers\RelationManager;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Columns\IconColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Contracts\View\View;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/**
 * Sizes of a product. Stock is shown, never edited as a field: opening stock on create and
 * "Adjust stock" (delta + reason + note) both book a StockLedger movement.
 */
class VariantsRelationManager extends RelationManager
{
    protected static string $relationship = 'variants';

    public static function getTitle(Model $ownerRecord, string $pageClass): string
    {
        return __('admin.variants.plural');
    }

    /** Also usable from the read-only view page, so staff with stock.update can adjust stock. */
    public function isReadOnly(): bool
    {
        return false;
    }

    public function form(Schema $schema): Schema
    {
        return $schema->columns(2)->components([
            TextInput::make('size_ml')
                ->label(__('admin.variants.size_ml'))
                ->required()
                ->integer()
                ->minValue(1)
                ->maxValue(10000)
                ->rule(fn (?ProductVariant $record) => Rule::unique('product_variants', 'size_ml')
                    ->where('product_id', $this->getOwnerRecord()->getKey())
                    ->ignore($record?->id)),
            TextInput::make('sku')
                ->label(__('admin.variants.sku'))
                ->required()
                ->maxLength(64)
                ->regex('/^[A-Za-z0-9][A-Za-z0-9._-]*$/')
                ->unique(ProductVariant::class, 'sku', ignoreRecord: true),
            TextInput::make('price')
                ->label(__('admin.variants.price'))
                ->required()
                ->integer()
                ->minValue(0)
                ->maxValue(1_000_000_000),
            TextInput::make('compare_at_price')
                ->label(__('admin.variants.compare_at_price'))
                ->helperText(__('admin.variants.compare_at_help'))
                ->integer()
                ->maxValue(1_000_000_000)
                ->gt('price'),
            TextInput::make('opening_stock')
                ->label(__('admin.variants.opening_stock'))
                ->integer()
                ->minValue(0)
                ->maxValue(AdjustStock::MAX_DELTA)
                ->default(0)
                ->visibleOn('create'),
            TextInput::make('stock')
                ->label(__('admin.variants.stock'))
                ->helperText(__('admin.variants.stock_readonly_help'))
                ->disabled()
                ->dehydrated(false)
                ->visibleOn('edit'),
            Toggle::make('is_active')->label(__('admin.variants.is_active'))->default(true),
            TextInput::make('sort')->label(__('admin.catalog.sort'))->integer()->minValue(-1000)->maxValue(1000)->default(0),
        ]);
    }

    public function table(Table $table): Table
    {
        $threshold = app(CommerceSettings::class)->low_stock_threshold;

        return $table
            ->modelLabel(__('admin.variants.label'))
            ->pluralModelLabel(__('admin.variants.plural'))
            ->recordTitleAttribute('sku')
            ->columns([
                TextColumn::make('size_ml')->label(__('admin.variants.size_ml'))->suffix(' '.__('admin.units.ml')),
                TextColumn::make('sku')->label(__('admin.variants.sku'))->searchable()->copyable(),
                TextColumn::make('price')->label(__('admin.variants.price'))->numeric(),
                TextColumn::make('compare_at_price')->label(__('admin.variants.compare_at_price'))->numeric()->placeholder('—'),
                TextColumn::make('stock')
                    ->label(__('admin.variants.stock'))
                    ->badge()
                    ->color(fn (int $state): string => $state === 0 ? 'danger' : ($state <= $threshold ? 'warning' : 'success')),
                IconColumn::make('is_active')->label(__('admin.variants.is_active'))->boolean(),
            ])
            ->headerActions([
                CreateAction::make()
                    ->using(fn (array $data): ProductVariant => $this->createVariant($data)),
            ])
            ->recordActions([
                $this->adjustStockAction(),
                ActionGroup::make([
                    Action::make('history')
                        ->label(__('admin.stock.history'))
                        ->icon(Heroicon::OutlinedClock)
                        ->color('gray')
                        ->modalSubmitAction(false)
                        ->modalCancelActionLabel(__('filament-actions::modal.actions.close.label'))
                        ->modalHeading(fn (ProductVariant $record): string => __('admin.stock.history').' — '.$record->sku)
                        ->modalContent(fn (ProductVariant $record): View => view('filament.stock.history', [
                            'movements' => StockMovement::query()->with(['admin', 'order'])->where('variant_id', $record->id)->latest('id')->limit(100)->get(),
                        ]))
                        ->visible(fn (): bool => Gate::forUser(Panel::admin())->allows('viewAny', StockMovement::class)),
                    EditAction::make()
                        ->using(fn (ProductVariant $record, array $data): ProductVariant => app(UpdateVariant::class)(Panel::admin(), $record, [
                            'size_ml' => (int) $data['size_ml'],
                            'sku' => (string) $data['sku'],
                            'price' => (int) $data['price'],
                            'compare_at_price' => filled($data['compare_at_price'] ?? null) ? (int) $data['compare_at_price'] : null,
                            'is_active' => (bool) ($data['is_active'] ?? true),
                            'sort' => (int) ($data['sort'] ?? 0),
                        ])),
                    DeleteAction::make()
                        ->using(function (ProductVariant $record): bool {
                            app(DeleteVariant::class)(Panel::admin(), $record);

                            return true;
                        }),
                ]),
            ]);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function createVariant(array $data): ProductVariant
    {
        $product = $this->getOwnerRecord();
        abort_unless($product instanceof Product, 404);

        return app(CreateVariant::class)(Panel::admin(), $product, [
            'size_ml' => (int) $data['size_ml'],
            'sku' => (string) $data['sku'],
            'price' => (int) $data['price'],
            'compare_at_price' => filled($data['compare_at_price'] ?? null) ? (int) $data['compare_at_price'] : null,
            'is_active' => (bool) ($data['is_active'] ?? true),
            'sort' => (int) ($data['sort'] ?? 0),
        ], (int) ($data['opening_stock'] ?? 0));
    }

    private function adjustStockAction(): Action
    {
        return Action::make('adjustStock')
            ->label(__('admin.stock.adjust'))
            ->icon(Heroicon::OutlinedArrowsUpDown)
            ->color('primary')
            ->visible(fn (ProductVariant $record): bool => Gate::forUser(Panel::admin())->allows('updateStock', $record))
            ->modalDescription(fn (ProductVariant $record): string => __('admin.stock.current', ['stock' => $record->stock]))
            ->modalSubmitActionLabel(__('admin.stock.adjust'))
            ->schema([
                TextInput::make('delta')
                    ->label(__('admin.stock.delta'))
                    ->helperText(__('admin.stock.delta_help'))
                    ->required()
                    ->integer()
                    ->minValue(-AdjustStock::MAX_DELTA)
                    ->maxValue(AdjustStock::MAX_DELTA)
                    // A signed number reads correctly only left-to-right ("-2", not "2-").
                    ->extraInputAttributes(['dir' => 'ltr'])
                    ->notIn(['0']),
                Select::make('reason')
                    ->label(__('admin.stock.reason'))
                    ->options(collect(AdjustStock::PANEL_REASONS)->mapWithKeys(fn (StockMovementReason $reason): array => [$reason->value => $reason->getLabel()])->all())
                    ->default(StockMovementReason::Import->value)
                    ->required()
                    ->live(),
                Textarea::make('note')
                    ->label(__('admin.stock.note'))
                    ->helperText(__('admin.stock.note_help'))
                    ->maxLength(500)
                    ->rows(2)
                    ->required(fn (Get $get): bool => $get('reason') === StockMovementReason::AdminAdjust->value),
            ])
            ->action(function (ProductVariant $record, array $data, Action $action): void {
                try {
                    $movement = app(AdjustStock::class)(
                        Panel::admin(),
                        $record,
                        (int) $data['delta'],
                        StockMovementReason::from((string) $data['reason']),
                        filled($data['note'] ?? null) ? (string) $data['note'] : null,
                    );
                } catch (InsufficientStock) {
                    Notification::make()->danger()->title(__('admin.stock.insufficient', ['stock' => $record->refresh()->stock]))->send();
                    $action->halt();

                    return;
                }

                Notification::make()->success()->title(__('admin.stock.adjusted', ['stock' => $movement->stock_after]))->send();
            });
    }
}
