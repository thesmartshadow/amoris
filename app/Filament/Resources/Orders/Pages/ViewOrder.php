<?php

namespace App\Filament\Resources\Orders\Pages;

use App\Actions\Orders\MarkOrderPaid;
use App\Actions\Orders\SetDeliveryFee;
use App\Actions\Orders\TransitionOrder;
use App\Actions\Orders\UnmarkOrderPaid;
use App\Domain\Catalog\Exceptions\InsufficientStock;
use App\Domain\Orders\Exceptions\IllegalOrderChange;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\StockDeductionMode;
use App\Filament\Resources\Orders\OrderResource;
use App\Filament\Support\Panel;
use App\Models\Order;
use Closure;
use Filament\Actions\Action;
use Filament\Actions\ActionGroup;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Notifications\Notification;
use Filament\Resources\Pages\ViewRecord;
use Filament\Support\Icons\Heroicon;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Number;

/**
 * Order detail with one button per transition the lifecycle allows from the current status (others
 * are hidden, and TransitionOrder rejects them server-side anyway), plus delivery fee, payment and print.
 */
class ViewOrder extends ViewRecord
{
    protected static string $resource = OrderResource::class;

    protected function getHeaderActions(): array
    {
        return [
            $this->transitionAction(OrderStatus::Confirmed, Heroicon::OutlinedCheckCircle, 'info'),
            $this->transitionAction(OrderStatus::Preparing, Heroicon::OutlinedArchiveBox, 'primary'),
            $this->transitionAction(OrderStatus::Completed, Heroicon::OutlinedCheckBadge, 'success'),
            Action::make('setDeliveryFee')
                ->label(__('admin.orders.actions.set_fee'))
                ->icon(Heroicon::OutlinedTruck)
                ->color(fn (): string => $this->order()->delivery_fee === null ? 'warning' : 'gray')
                ->visible(fn (): bool => ! $this->order()->status->isTerminal() && Gate::forUser(Panel::admin())->allows('update', $this->order()))
                ->fillForm(fn (): array => ['delivery_fee' => $this->order()->delivery_fee])
                ->schema([
                    TextInput::make('delivery_fee')
                        ->label(__('admin.orders.delivery_fee'))
                        ->required()
                        ->integer()
                        ->minValue(0)
                        ->maxValue(SetDeliveryFee::MAX_FEE)
                        ->suffix(__('admin.money.iqd')),
                ])
                ->action(fn (array $data, Action $action) => $this->run($action, fn () => app(SetDeliveryFee::class)(Panel::admin(), $this->order(), (int) $data['delivery_fee']))),
            Action::make('markPaid')
                ->label(__('admin.orders.actions.mark_paid'))
                ->icon(Heroicon::OutlinedBanknotes)
                ->color('success')
                ->visible(fn (): bool => $this->order()->payment_status === PaymentStatus::Unpaid
                    && $this->order()->status !== OrderStatus::Cancelled
                    && Gate::forUser(Panel::admin())->allows('markPaid', $this->order()))
                ->requiresConfirmation()
                ->modalDescription(fn (): string => __('admin.orders.actions.mark_paid_confirm', ['total' => Number::format($this->order()->total).' '.__('admin.money.iqd')]))
                ->action(fn (Action $action) => $this->run($action, fn () => app(MarkOrderPaid::class)(Panel::admin(), $this->order()))),
            ActionGroup::make([
                Action::make('unmarkPaid')
                    ->label(__('admin.orders.actions.unmark_paid'))
                    ->icon(Heroicon::OutlinedArrowUturnLeft)
                    ->color('danger')
                    ->visible(fn (): bool => $this->order()->payment_status === PaymentStatus::Paid
                        && Gate::forUser(Panel::admin())->allows('unmarkPaid', $this->order()))
                    ->requiresConfirmation()
                    ->modalDescription(__('admin.orders.actions.unmark_paid_confirm'))
                    ->schema([
                        Textarea::make('reason')
                            ->label(__('admin.orders.actions.unmark_paid_reason'))
                            ->required()
                            ->maxLength(UnmarkOrderPaid::MAX_REASON)
                            ->rows(2),
                    ])
                    ->action(fn (array $data, Action $action) => $this->run($action, fn () => app(UnmarkOrderPaid::class)(Panel::admin(), $this->order(), (string) $data['reason']))),
                Action::make('print')
                    ->label(__('admin.orders.actions.print'))
                    ->icon(Heroicon::OutlinedPrinter)
                    ->url(fn (): string => route('filament.admin.orders.print', $this->order()))
                    ->openUrlInNewTab(),
                $this->transitionAction(OrderStatus::Cancelled, Heroicon::OutlinedXCircle, 'danger'),
            ]),
        ];
    }

    private function transitionAction(OrderStatus $to, Heroicon $icon, string $color): Action
    {
        $cancel = $to === OrderStatus::Cancelled;

        return Action::make('to_'.$to->value)
            ->label(__('admin.orders.actions.'.$to->value))
            ->icon($icon)
            ->color($color)
            ->visible(fn (): bool => $this->order()->status->canTransitionTo($to)
                && ! ($cancel && $this->order()->payment_status === PaymentStatus::Paid)
                && Gate::forUser(Panel::admin())->allows($cancel ? 'cancel' : 'update', $this->order()))
            ->requiresConfirmation()
            ->modalDescription(fn (): ?string => $to === OrderStatus::Confirmed
                && $this->order()->rules_snapshot->stockDeduction === StockDeductionMode::OnConfirm
                && $this->order()->stock_deducted_at === null
                    ? (string) __('admin.orders.actions.confirm_on_confirm_mode')
                    : null)
            ->schema([
                Textarea::make('note')
                    ->label($cancel ? __('admin.orders.actions.cancel_reason') : __('admin.orders.actions.note'))
                    ->required($cancel)
                    ->maxLength(500)
                    ->rows(2),
            ])
            ->action(fn (array $data, Action $action) => $this->run(
                $action,
                fn () => app(TransitionOrder::class)(Panel::admin(), $this->order(), $to, isset($data['note']) ? (string) $data['note'] : null),
            ));
    }

    /**
     * @param  Closure(): mixed  $change
     */
    private function run(Action $action, Closure $change): void
    {
        try {
            $change();
        } catch (InsufficientStock) {
            Notification::make()->danger()->title(__('admin.orders.actions.insufficient_stock'))->persistent()->send();
            $action->halt();
        } catch (IllegalOrderChange) {
            Notification::make()->danger()->title(__('admin.orders.actions.illegal'))->send();
            $action->halt();
        }

        $this->order()->refresh();
        Notification::make()->success()->title(__('admin.orders.actions.done'))->send();
    }

    private function order(): Order
    {
        $record = $this->getRecord();
        abort_unless($record instanceof Order, 404);

        return $record;
    }
}
