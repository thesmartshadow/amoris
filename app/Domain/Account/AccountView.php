<?php

namespace App\Domain\Account;

use App\Models\Address;
use App\Models\Governorate;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusHistory;
use App\Models\User;
use Carbon\CarbonImmutable;
use DateTimeInterface;

/**
 * What the account pages show — only the customer's own data and only the fields the UI reads.
 * Orders are read from their snapshot (names, prices, address), never from today's catalog.
 * Times are sent in the store's time zone (DOMAIN §7). Staff notes are internal: not shown.
 */
final class AccountView
{
    /**
     * @return array{name: string, email: string, phone: string|null, verified: bool}
     */
    public function profile(User $user): array
    {
        return [
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'verified' => $user->email_verified_at !== null,
        ];
    }

    /**
     * @return array{id: int, label: string|null, recipientName: string, phone: string, governorateId: int, governorate: string, area: string, addressLine: string, notes: string|null, isDefault: bool, needsReview: bool}
     */
    public function address(Address $address, string $locale): array
    {
        return [
            'id' => $address->id,
            'label' => $address->label,
            'recipientName' => $address->recipient_name,
            'phone' => $address->phone,
            'governorateId' => $address->governorate_id,
            'governorate' => (string) $address->governorate->getTranslation('name', $locale),
            'area' => $address->area,
            'addressLine' => $address->address_line,
            'notes' => $address->notes,
            'isDefault' => $address->is_default,
            'needsReview' => $address->needs_review,
        ];
    }

    /**
     * Active governorates in the owner's order; an address's own (since deactivated) one stays
     * selectable while editing it.
     *
     * @return list<array{id: int, name: string}>
     */
    public function governorates(string $locale, ?int $include = null): array
    {
        return array_values(Governorate::query()
            ->where(fn ($query) => $query->where('is_active', true)->when($include !== null, fn ($q) => $q->orWhere('id', $include)))
            ->orderBy('sort')->orderBy('id')
            ->get()
            ->map(fn (Governorate $governorate): array => [
                'id' => $governorate->id,
                'name' => (string) $governorate->getTranslation('name', $locale),
            ])
            ->all());
    }

    /**
     * @return array{number: string, placedAt: string, status: string, paymentStatus: string, total: int, deliveryFee: int|null, items: int, href: string}
     */
    public function orderSummary(Order $order, string $locale): array
    {
        return [
            'number' => $order->number,
            'placedAt' => $this->time($order->placed_at),
            'status' => $order->status->value,
            'paymentStatus' => $order->payment_status->value,
            'total' => $order->total,
            'deliveryFee' => $order->delivery_fee,
            // summed in the list query (withSum), from the loaded lines on the detail page
            'items' => (int) ($order->getAttribute('items_qty')
                ?? ($order->relationLoaded('items') ? $order->items->sum('qty') : $order->items()->sum('qty'))),
            'href' => route('store.account.orders.show', ['locale' => $locale, 'number' => $order->number]),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function orderDetail(Order $order, string $locale, bool $canCancel): array
    {
        $order->loadMissing(['items', 'statusHistory']);

        return [
            ...$this->orderSummary($order, $locale),
            'subtotal' => $order->subtotal,
            'discountTotal' => $order->discount_total,
            'lines' => $order->items->sortBy('id')->values()->map(fn (OrderItem $item): array => [
                'name' => $this->pick($item->product_name_snapshot, $locale),
                'brand' => $this->pick($item->brand_name_snapshot, 'en'),
                'gender' => $item->gender_snapshot->value,
                'size' => $item->size_ml,
                'qty' => $item->qty,
                'unitPrice' => $item->unit_price,
                'lineTotal' => $item->line_total,
            ])->all(),
            'shipping' => [
                'recipientName' => $order->shipping_recipient_name,
                'phone' => $order->shipping_phone,
                'governorate' => $this->pick($order->shipping_governorate_name, $locale),
                'area' => $order->shipping_area,
                'addressLine' => $order->shipping_address_line,
                'notes' => $order->shipping_notes,
            ],
            'customerNote' => $order->customer_note,
            // status changes only: fee and payment entries keep the status (from = to) and are
            // shown as the payment/fee lines, not as a repeated step
            'history' => $order->statusHistory->sortBy('id')
                ->filter(fn (OrderStatusHistory $row): bool => $row->from_status !== $row->to_status)
                ->values()->map(fn (OrderStatusHistory $row): array => [
                    'status' => $row->to_status->value,
                    'at' => $this->time($row->created_at),
                ])->all(),
            'paidAt' => $order->paid_at === null ? null : $this->time($order->paid_at),
            'canCancel' => $canCancel,
            'cancelHref' => route('store.account.orders.cancel', ['locale' => $locale, 'number' => $order->number]),
        ];
    }

    /**
     * @param  array<string, string>  $translations
     */
    private function pick(array $translations, string $locale): string
    {
        return (string) ($translations[$locale] ?? $translations['en'] ?? $translations['ar'] ?? reset($translations) ?: '');
    }

    private function time(DateTimeInterface $at): string
    {
        return CarbonImmutable::instance($at)->setTimezone((string) config('amoris.timezone'))->toIso8601String();
    }
}
