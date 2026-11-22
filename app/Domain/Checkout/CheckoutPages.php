<?php

namespace App\Domain\Checkout;

use App\Actions\Account\SaveAddress;
use App\Domain\Account\AccountView;
use App\Domain\Orders\RulesSnapshot;
use App\Domain\Storefront\StorefrontCatalog;
use App\Models\Address;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Governorate;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\ProductVariant;
use App\Models\User;
use App\Settings\CommerceSettings;
use App\Settings\DeliverySettings;

/**
 * What the cart, checkout and success pages show (P07). Prices and totals are the server's, read
 * now; the checkout page carries one signed quote per governorate (design §5).
 *
 * @phpstan-type CartLine array{variant: int, name: string, brand: string, gender: string, size: int, qty: int, unitPrice: int, lineTotal: int, max: int, href: string|null, image: array{src: string, srcset: string}|null, problem: array<string, int|string>|null}
 */
final class CheckoutPages
{
    public function __construct(
        private CartContents $contents,
        private StorefrontCatalog $catalog,
        private CommerceSettings $commerce,
        private DeliverySettings $delivery,
        private AccountView $account,
    ) {}

    /**
     * @param  list<array{item: CartItem, state: LineState|null, problem: LineProblem|null, variant: ProductVariant|null}>|null  $lines  already loaded lines (checkout)
     * @return array{lines: list<CartLine>, subtotal: int, count: int, blocked: bool, priceNotes: bool}
     */
    public function cart(?Cart $cart, string $locale, ?array $lines = null): array
    {
        $lines ??= $cart === null ? [] : $this->contents->lines($cart);
        $shown = array_map(fn (array $line): array => $this->line($line, $locale), $lines);

        return [
            'lines' => $shown,
            'subtotal' => array_sum(array_column($shown, 'lineTotal')),
            'count' => array_sum(array_column($shown, 'qty')),
            'blocked' => collect($lines)->contains(fn (array $line): bool => $line['problem']?->blocks() === true),
            'priceNotes' => collect($lines)->contains(fn (array $line): bool => $line['problem']?->code === LineProblem::PRICE_CHANGED),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function checkout(User $user, Cart $cart, string $key, string $locale): array
    {
        $lines = $this->contents->lines($cart);
        $priced = CartContents::priced($lines);
        $rules = RulesSnapshot::current();
        $addresses = $user->addresses()->with('governorate')->orderByDesc('is_default')->latest('id')->get();
        $shown = $addresses->filter(fn (Address $a): bool => $a->governorate->is_active)->values();

        return [
            'idempotencyKey' => $key,
            'cart' => $this->cart($cart, $locale, $lines),
            'governorates' => Governorate::query()->where('is_active', true)->orderBy('sort')->orderBy('id')->get()
                ->map(function (Governorate $governorate) use ($priced, $rules, $locale): array {
                    $quote = CheckoutQuotes::quote($governorate, $priced, $rules);

                    return [
                        'id' => $governorate->id,
                        'name' => (string) $governorate->getTranslation('name', $locale),
                        'fee' => $quote->fee,
                        'total' => $quote->total,
                        'quote' => $quote->sign(),
                    ];
                })->values()->all(),
            'addresses' => $shown->map(fn (Address $a): array => $this->account->address($a, $locale))->values()->all(),
            // the default (else the newest) is preselected, unless an address still needs review
            // after the owner's first reset: then the customer chooses one (P08 step 0)
            'selectedAddressId' => $shown->contains('needs_review', true) ? null : $shown->first()?->id,
            'addressBookFull' => $addresses->count() >= SaveAddress::MAX_ADDRESSES,
            'suggested' => ['recipientName' => $user->name, 'phone' => $user->phone],
            'feeMode' => $rules->deliveryFeeMode->value,
            'deliveryNote' => $this->note($locale),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function done(Order $order, string $locale): array
    {
        return [
            'order' => [
                'number' => $order->number,
                'placedAt' => $order->placed_at->toIso8601String(),
                'lines' => $order->items()->orderBy('id')->get()->map(fn (OrderItem $item): array => [
                    'name' => (string) ($item->product_name_snapshot[$locale] ?? reset($item->product_name_snapshot)),
                    'brand' => (string) ($item->brand_name_snapshot['en'] ?? reset($item->brand_name_snapshot)),
                    'gender' => $item->gender_snapshot->value,
                    'size' => $item->size_ml,
                    'qty' => $item->qty,
                    'lineTotal' => $item->line_total,
                ])->all(),
                'subtotal' => $order->subtotal,
                'deliveryFee' => $order->delivery_fee,
                'feePending' => $order->delivery_fee === null,
                'total' => $order->total,
                'shipping' => [
                    'recipientName' => $order->shipping_recipient_name,
                    'phone' => $order->shipping_phone,
                    'governorate' => (string) ($order->shipping_governorate_name[$locale] ?? reset($order->shipping_governorate_name)),
                    'area' => $order->shipping_area,
                    'addressLine' => $order->shipping_address_line,
                    'notes' => $order->shipping_notes,
                ],
                'href' => route('store.account.orders.show', ['locale' => $locale, 'number' => $order->number]),
            ],
            'deliveryNote' => $this->note($locale),
        ];
    }

    /**
     * @param  array{item: CartItem, state: LineState|null, problem: LineProblem|null, variant: ProductVariant|null}  $line
     * @return CartLine
     */
    private function line(array $line, string $locale): array
    {
        $variant = $line['variant'];
        $product = $variant?->product;
        $state = $line['state'];
        $price = $state->price ?? 0;
        $qty = $line['item']->qty;

        return [
            'variant' => $line['item']->variant_id,
            'name' => $product === null ? '' : (string) $product->getTranslation('name', $locale),
            'brand' => $product === null ? '' : (string) $product->brand->getTranslation('name', 'en'),
            'gender' => $product->gender->value ?? 'unisex',
            'size' => $variant->size_ml ?? 0,
            'qty' => $qty,
            'unitPrice' => $price,
            'lineTotal' => $price * $qty,
            'max' => $state !== null && $state->onSale ? max(0, min($state->stock, $this->commerce->max_qty_per_line)) : 0,
            'href' => $product === null ? null : route('store.product', ['locale' => $locale, 'product' => $product->slug]),
            'image' => $product === null ? null : $this->catalog->image($product),
            'problem' => $line['problem']?->toArray(),
        ];
    }

    private function note(string $locale): ?string
    {
        $note = $this->delivery->checkout_note[$locale] ?? null;

        return is_string($note) && trim($note) !== '' ? $note : null;
    }
}
