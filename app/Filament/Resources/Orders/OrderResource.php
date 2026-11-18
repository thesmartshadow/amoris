<?php

namespace App\Filament\Resources\Orders;

use App\Domain\Orders\StockShortfall;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Filament\Resources\Orders\Pages\ListOrders;
use App\Filament\Resources\Orders\Pages\ViewOrder;
use App\Filament\Support\AdminNavigationGroup;
use App\Models\Governorate;
use App\Models\Order;
use BackedEnum;
use Filament\Actions\ViewAction;
use Filament\Forms\Components\DatePicker;
use Filament\Infolists\Components\TextEntry;
use Filament\Infolists\Components\ViewEntry;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\Filter;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Number;
use UnitEnum;

/**
 * Orders (orders.view). Read from the order's own snapshots; every change is a header action on the
 * view page that calls an order Action. Orders are never created or deleted here.
 */
class OrderResource extends Resource
{
    protected static ?string $model = Order::class;

    /** Our labels are written as sentences (and Arabic has no case). */
    protected static bool $hasTitleCaseModelLabel = false;

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedShoppingBag;

    protected static string|UnitEnum|null $navigationGroup = AdminNavigationGroup::Orders;

    protected static ?int $navigationSort = 10;

    protected static ?string $recordTitleAttribute = 'number';

    public static function getModelLabel(): string
    {
        return __('admin.orders.label');
    }

    public static function getPluralModelLabel(): string
    {
        return __('admin.orders.plural');
    }

    public static function getNavigationBadge(): ?string
    {
        $count = Order::query()->where('status', OrderStatus::New)->count();

        return $count > 0 ? (string) $count : null;
    }

    public static function infolist(Schema $schema): Schema
    {
        $money = fn (?int $amount): string => $amount === null ? __('admin.orders.fee_unknown') : Number::format($amount).' '.__('admin.money.iqd');

        return $schema->columns(3)->components([
            Section::make(__('admin.orders.sections.summary'))
                ->columnSpan(2)
                ->columns(3)
                ->schema([
                    TextEntry::make('number')->label(__('admin.orders.number'))->weight('bold')->copyable(),
                    TextEntry::make('placed_at')->label(__('admin.orders.placed_at'))->dateTime('Y-m-d H:i', 'Asia/Baghdad'),
                    TextEntry::make('status')->label(__('admin.orders.status'))->badge()->color(fn (OrderStatus $state): string => self::statusColor($state)),
                    TextEntry::make('payment_status')->label(__('admin.orders.payment_status'))->badge()
                        ->color(fn (PaymentStatus $state): string => $state === PaymentStatus::Paid ? 'success' : 'gray')
                        ->helperText(__('admin.orders.payment_method')),
                    TextEntry::make('stock_warning')
                        ->label(__('admin.orders.stock_column'))
                        ->columnSpanFull()
                        ->visible(fn (Order $record): bool => StockShortfall::isShort($record))
                        ->state(fn (Order $record): string => (string) __('admin.orders.insufficient_stock_badge'))
                        ->badge()
                        ->color('danger')
                        ->icon('heroicon-m-exclamation-triangle')
                        ->helperText(fn (Order $record): string => collect(StockShortfall::lines($record))
                            ->map(fn (array $line): string => $line['name'].' '.$line['size'].' ml — '.__('admin.orders.insufficient_stock_line', ['qty' => $line['qty'], 'stock' => $line['stock']]))
                            ->implode(' · ')),
                    TextEntry::make('subtotal')->label(__('admin.orders.subtotal'))->formatStateUsing(fn (int $state): string => $money($state)),
                    TextEntry::make('delivery_fee')->label(__('admin.orders.delivery_fee'))
                        ->state(fn (Order $record): string => $money($record->delivery_fee)),
                    TextEntry::make('discount_total')->label(__('admin.orders.savings'))
                        ->formatStateUsing(fn (int $state): string => $money($state))
                        ->visible(fn (Order $record): bool => $record->discount_total > 0),
                    TextEntry::make('total')->label(__('admin.orders.total'))->weight('bold')
                        ->formatStateUsing(fn (int $state): string => $money($state))
                        ->helperText(fn (Order $record): ?string => $record->delivery_fee === null ? (string) __('admin.orders.total_excludes_fee') : null),
                    TextEntry::make('cancel_reason')->label(__('admin.orders.actions.cancel_reason'))
                        ->visible(fn (Order $record): bool => filled($record->cancel_reason)),
                ]),
            Section::make(__('admin.orders.sections.shipping'))
                ->columnSpan(1)
                ->schema([
                    TextEntry::make('customer_name')->label(__('admin.orders.customer'))
                        ->helperText(fn (Order $record): string => $record->customer_email),
                    TextEntry::make('shipping_recipient_name')->label(__('admin.orders.recipient')),
                    TextEntry::make('shipping_phone')->label(__('admin.orders.phone'))
                        ->url(fn (Order $record): string => 'tel:'.$record->shipping_phone),
                    TextEntry::make('shipping_governorate_name')->label(__('admin.orders.governorate'))
                        ->state(fn (Order $record): string => $record->shipping_governorate_name[app()->getLocale()] ?? $record->shipping_governorate_name['ar'] ?? ''),
                    TextEntry::make('shipping_area')->label(__('admin.orders.area')),
                    TextEntry::make('shipping_address_line')->label(__('admin.orders.address')),
                    TextEntry::make('shipping_notes')->label(__('admin.orders.shipping_notes'))->placeholder('—'),
                    TextEntry::make('customer_note')->label(__('admin.orders.customer_note'))->placeholder('—'),
                ]),
            Section::make(__('admin.orders.sections.items'))
                ->columnSpan(2)
                ->schema([
                    ViewEntry::make('items')->hiddenLabel()->view('filament.orders.items'),
                ]),
            Section::make(__('admin.orders.sections.rules'))
                ->description(__('admin.orders.rules.help'))
                ->columnSpan(1)
                ->schema([
                    TextEntry::make('rules_stock')->label(__('admin.orders.rules.stock_deduction'))
                        ->state(fn (Order $record): string => $record->rules_snapshot->stockDeduction->getLabel()),
                    TextEntry::make('rules_fee')->label(__('admin.orders.rules.delivery_fee_mode'))
                        ->state(fn (Order $record): string => $record->rules_snapshot->deliveryFeeMode->getLabel()
                            .($record->rules_snapshot->flatFee !== null ? ' ('.$money($record->rules_snapshot->flatFee).')' : '')),
                    TextEntry::make('rules_cancel')->label(__('admin.orders.rules.customer_cancel_until'))
                        ->state(fn (Order $record): string => $record->rules_snapshot->customerCancelUntil->getLabel()),
                    TextEntry::make('stock_deducted_at')->label(__('admin.orders.rules.stock_deducted_at'))->dateTime('Y-m-d H:i', 'Asia/Baghdad')->placeholder('—'),
                    TextEntry::make('stock_restored_at')->label(__('admin.orders.rules.stock_restored_at'))->dateTime('Y-m-d H:i', 'Asia/Baghdad')->placeholder('—'),
                ]),
            Section::make(__('admin.orders.sections.history'))
                ->columnSpanFull()
                ->schema([
                    ViewEntry::make('history')->hiddenLabel()->view('filament.orders.history'),
                ]),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->defaultSort('placed_at', 'desc')
            ->columns([
                TextColumn::make('number')->label(__('admin.orders.number'))->searchable()->weight('medium'),
                TextColumn::make('placed_at')->label(__('admin.orders.placed_at'))->dateTime('Y-m-d H:i', 'Asia/Baghdad')->sortable(),
                TextColumn::make('customer_name')
                    ->label(__('admin.orders.customer'))
                    ->searchable(['customer_name', 'shipping_recipient_name', 'shipping_phone'])
                    ->description(fn (Order $record): string => $record->shipping_phone),
                TextColumn::make('shipping_governorate_name')
                    ->label(__('admin.orders.governorate'))
                    ->state(fn (Order $record): string => $record->shipping_governorate_name[app()->getLocale()] ?? $record->shipping_governorate_name['ar'] ?? ''),
                TextColumn::make('total')->label(__('admin.orders.total'))->numeric()->sortable()
                    ->description(fn (Order $record): ?string => $record->delivery_fee === null ? (string) __('admin.orders.fee_unknown') : null),
                TextColumn::make('status')->label(__('admin.orders.status'))->badge()->color(fn (OrderStatus $state): string => self::statusColor($state)),
                TextColumn::make('payment_status')->label(__('admin.orders.payment_status'))->badge()
                    ->color(fn (PaymentStatus $state): string => $state === PaymentStatus::Paid ? 'success' : 'gray'),
                // on_confirm orders asking for more than today's stock (computed now, no stored state)
                TextColumn::make('stock_warning')
                    ->label(__('admin.orders.stock_column'))
                    ->state(fn (Order $record): ?string => StockShortfall::isShort($record) ? (string) __('admin.orders.insufficient_stock_badge') : null)
                    ->badge()
                    ->color('danger')
                    ->icon('heroicon-m-exclamation-triangle'),
            ])
            ->modifyQueryUsing(fn ($query) => $query->with('items.variant:id,stock'))
            ->filters([
                SelectFilter::make('status')->label(__('admin.orders.status'))->options(OrderStatus::class)->multiple(),
                SelectFilter::make('payment_status')->label(__('admin.orders.payment_status'))->options(PaymentStatus::class),
                SelectFilter::make('shipping_governorate_id')
                    ->label(__('admin.orders.governorate'))
                    ->options(fn (): array => Governorate::query()->orderBy('sort')->get()
                        ->mapWithKeys(fn (Governorate $governorate): array => [$governorate->id => (string) $governorate->getTranslation('name', app()->getLocale())])
                        ->all()),
                Filter::make('placed_at')
                    ->schema([
                        DatePicker::make('from')->label(__('admin.orders.date_from')),
                        DatePicker::make('until')->label(__('admin.orders.date_until')),
                    ])
                    ->columns(2)
                    ->query(fn (Builder $query, array $data): Builder => $query
                        // Dates are Baghdad calendar days; placed_at is stored in UTC.
                        ->when($data['from'] ?? null, fn (Builder $query, string $date) => $query->where('placed_at', '>=', Carbon::parse($date, 'Asia/Baghdad')->startOfDay()->utc()))
                        ->when($data['until'] ?? null, fn (Builder $query, string $date) => $query->where('placed_at', '<=', Carbon::parse($date, 'Asia/Baghdad')->endOfDay()->utc()))),
            ])
            ->recordActions([
                ViewAction::make(),
            ])
            ->toolbarActions([]);
    }

    public static function statusColor(OrderStatus $status): string
    {
        return match ($status) {
            OrderStatus::New => 'warning',
            OrderStatus::Confirmed => 'info',
            OrderStatus::Preparing => 'primary',
            OrderStatus::Completed => 'success',
            OrderStatus::Cancelled => 'danger',
        };
    }

    public static function getPages(): array
    {
        return [
            'index' => ListOrders::route('/'),
            'view' => ViewOrder::route('/{record}'),
        ];
    }
}
