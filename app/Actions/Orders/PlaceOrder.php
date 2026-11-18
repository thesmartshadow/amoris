<?php

namespace App\Actions\Orders;

use App\Actions\Account\SaveAddress;
use App\Domain\Checkout\CartContents;
use App\Domain\Checkout\CheckoutQuotes;
use App\Domain\Checkout\CheckoutRejected;
use App\Domain\Checkout\LineProblem;
use App\Domain\Checkout\Quote;
use App\Domain\Orders\OrderNumberGenerator;
use App\Domain\Orders\OrderStock;
use App\Domain\Orders\RulesSnapshot;
use App\Domain\Phone\IraqiPhone;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\StockDeductionMode;
use App\Enums\StockMovementReason;
use App\Events\OrderPlaced;
use App\Models\Address;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Governorate;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusHistory;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use App\Settings\AccountSettings;
use App\Settings\CommerceSettings;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

/**
 * A customer places an order from their cart (DOMAIN §3–§4; design docs/design/P07-ORDER-DESIGN.md).
 *
 * Read COMMITTED + row locks in the global order cart → products → variants (→ the user's address
 * rows when a new address is saved). Every decision is taken on locked rows: availability, the
 * per-line limit, prices (from product_variants, never the request), the fee under the rules read
 * once, and the customer's signed quote (what the page showed must equal what is charged). Any
 * problem → CheckoutRejected and nothing is written. Stock follows the snapshotted mode through
 * OrderStock / StockLedger. OrderPlaced fires after the outermost commit only.
 *
 * Idempotent: one key = one order. A replay by the same customer returns that order; by anyone
 * else it is refused without detail.
 */
final class PlaceOrder
{
    public function __construct(
        private CommerceSettings $commerce,
        private AccountSettings $accounts,
        private OrderNumberGenerator $numbers,
        private OrderStock $stock,
        private SaveAddress $saveAddress,
    ) {}

    /**
     * @param  array<string, mixed>  $input  the checkout form; prices/totals/ownership in it are ignored
     *
     * @throws CheckoutRejected
     */
    public function __invoke(User $user, array $input): Order
    {
        if ($this->accounts->require_verified_email && ! $user->hasVerifiedEmail()) {
            throw CheckoutRejected::field('checkout', __('store.checkout.verify_first'));
        }

        $key = Validator::make($input, ['idempotency_key' => ['required', 'uuid']])->validate()['idempotency_key'];
        $key = strtolower((string) $key);

        if (($replayed = $this->replay($user, $key)) !== null) {
            return $replayed;
        }

        $cartId = Cart::query()->where('user_id', $user->id)->value('id');
        if ($cartId === null || ! CartItem::query()->where('cart_id', $cartId)->exists()) {
            // a retry whose first attempt committed since the check above: that order, not "empty"
            return $this->replay($user, $key) ?? throw CheckoutRejected::field('cart', __('store.checkout.cart_empty'));
        }

        $shipping = $this->shipping($user, $input);
        $note = is_string($input['customer_note'] ?? null) && trim($input['customer_note']) !== '' ? trim($input['customer_note']) : null;
        if ($note !== null && mb_strlen($note) > 500) {
            throw CheckoutRejected::field('customer_note', __('validation.max.string', ['attribute' => __('validation.attributes.customer_note'), 'max' => 500]));
        }
        $locale = app()->getLocale();

        try {
            return DB::transaction(fn (): Order => $this->place($user, $key, $input, $shipping, $note, $locale), attempts: 3);
        } catch (UniqueConstraintViolationException $e) {
            // the transaction is gone (PostgreSQL aborted it); a fresh statement looks the key up
            if (! str_contains($e->getMessage(), 'orders_idempotency_key_unique')) {
                throw $e;
            }

            return $this->replay($user, $key) ?? throw CheckoutRejected::field('checkout', __('store.checkout.expired'));
        }
    }

    /**
     * @param  array<string, mixed>  $input
     * @param  array{address: Address|null, data: array<string, mixed>, governorate_id: int, save: bool}  $shipping
     */
    private function place(User $user, string $key, array $input, array $shipping, ?string $note, string $locale): Order
    {
        // 1. the cart row: serializes this customer's checkouts, cart edits and sign-in merges
        $cart = Cart::query()->where('user_id', $user->id)->lockForUpdate()->first();

        // 2. the double-click: a request that waited on the cart lock sees the committed order
        if (($replayed = $this->replay($user, $key)) !== null) {
            return $replayed;
        }

        $items = $cart === null ? collect() : CartItem::query()->where('cart_id', $cart->id)->orderBy('variant_id')->get(['id', 'variant_id', 'qty']);
        if ($cart === null || $items->isEmpty()) {
            throw CheckoutRejected::field('cart', __('store.checkout.cart_empty'));
        }

        // 3. products then variants, id order (StockLedger's order; the variant trigger writes products)
        $variantIds = $items->pluck('variant_id')->map(fn ($id): int => (int) $id)->all();
        $productIds = ProductVariant::query()->whereKey($variantIds)->distinct()->orderBy('product_id')->pluck('product_id')->all();
        Product::query()->whereKey($productIds)->orderBy('id')->lockForUpdate()->pluck('id');
        ProductVariant::query()->whereKey($variantIds)->orderBy('id')->lockForUpdate()->pluck('id');
        $states = CartContents::states($variantIds);

        // 4. every line, every problem
        $problems = [];
        foreach ($items as $item) {
            $problem = LineProblem::of($states[$item->variant_id] ?? null, $item->qty, $this->commerce->max_qty_per_line);
            if ($problem !== null) {
                $problems[$item->variant_id] = $problem;
            }
        }
        if ($problems !== []) {
            throw CheckoutRejected::lines($problems);
        }

        // 5. the rules, read once, and the fee for the chosen governorate
        $rules = RulesSnapshot::current();
        $governorate = Governorate::query()->whereKey($shipping['governorate_id'])->where('is_active', true)->first()
            ?? throw CheckoutRejected::field($shipping['address'] !== null ? 'address_id' : 'governorate_id', __('store.checkout.governorate_closed'));
        $priced = array_map(fn (CartItem $item): array => [(int) $item->variant_id, $item->qty, $states[$item->variant_id]->price], $items->all());
        $charged = CheckoutQuotes::quote($governorate, $priced, $rules);

        // 6. the customer pays what they saw
        $shown = Quote::verify($input['quote'] ?? null);
        if ($shown === null) {
            throw CheckoutRejected::quote(null);
        }
        if (! $shown->equals($charged)) {
            throw CheckoutRejected::quote($this->difference($shown, $charged));
        }

        // 7. writes
        if ($shipping['save'] && $shipping['address'] === null
            && Address::query()->where('user_id', $user->id)->count() < SaveAddress::MAX_ADDRESSES) {
            try {
                ($this->saveAddress)($user, $shipping['data']);
            } catch (ValidationException) {
                // the book filled up in another tab meanwhile: this address is for this order only
            }
        }

        $now = now();
        $subtotal = array_sum(array_map(fn (array $line): int => $line[1] * $line[2], $priced));
        $order = new Order;
        $order->forceFill([
            'number' => $this->numbers->next($now),
            'user_id' => $user->id,
            'customer_name' => $user->name,
            'customer_email' => $user->email,
            'status' => OrderStatus::New,
            'payment_status' => PaymentStatus::Unpaid,
            'subtotal' => $subtotal,
            'discount_total' => 0,
            'delivery_fee' => $charged->fee,
            'total' => $charged->total,
            'idempotency_key' => $key,
            'rules_snapshot' => $rules,
            'shipping_recipient_name' => $shipping['data']['recipient_name'],
            'shipping_phone' => $shipping['data']['phone'],
            'shipping_governorate_id' => $governorate->id,
            'shipping_governorate_name' => $governorate->getTranslations('name'),
            'shipping_area' => $shipping['data']['area'],
            'shipping_address_line' => $shipping['data']['address_line'],
            'shipping_notes' => $shipping['data']['notes'] ?? null,
            'customer_note' => $note,
            'locale' => $locale,
            'placed_at' => $now,
        ])->save();

        $variants = ProductVariant::query()->whereKey($variantIds)->with(['product.brand', 'product.media'])->get()->keyBy('id');
        $sum = 0;
        foreach ($items as $item) {
            /** @var ProductVariant $variant */
            $variant = $variants->get($item->variant_id);
            $price = $states[$item->variant_id]->price;
            $sum += $price * $item->qty;
            (new OrderItem)->forceFill([
                'order_id' => $order->id,
                'variant_id' => $variant->id,
                'product_id' => $variant->product_id,
                'product_name_snapshot' => $variant->product->getTranslations('name'),
                'brand_name_snapshot' => $variant->product->brand->getTranslations('name'),
                'gender_snapshot' => $variant->product->gender,
                'size_ml' => $variant->size_ml,
                'sku' => $variant->sku,
                'unit_price' => $price,
                'compare_at_price' => $states[$item->variant_id]->compareAtPrice,
                'qty' => $item->qty,
                'line_total' => $price * $item->qty,
                'image_path_snapshot' => $this->image($variant->product),
            ])->save();
        }
        if ($sum !== $subtotal) {
            throw new \LogicException('Order lines do not add up to the subtotal.');
        }

        (new OrderStatusHistory)->forceFill([
            'order_id' => $order->id,
            'from_status' => null,
            'to_status' => OrderStatus::New,
            'user_id' => $user->id,
        ])->save();

        if ($rules->stockDeduction === StockDeductionMode::OnPlace) {
            $this->stock->deduct($order, StockMovementReason::OrderPlaced, null, $now);
            $order->save();
        }

        CartItem::query()->where('cart_id', $cart->id)->delete();

        OrderPlaced::dispatch($order);

        return $order;
    }

    /**
     * The order this key already made: this customer's → returned; another customer's → refused.
     * Reads the database each time (a parallel request may have committed since the last call).
     *
     * @phpstan-impure
     */
    private function replay(User $user, string $key): ?Order
    {
        $order = Order::query()->where('idempotency_key', $key)->first();
        if ($order === null) {
            return null;
        }
        if ($order->user_id !== $user->id) {
            Log::warning('Checkout key reused by another customer.', ['order_id' => $order->id, 'user_id' => $user->id]);

            throw CheckoutRejected::field('checkout', __('store.checkout.expired'));
        }

        return $order;
    }

    /**
     * Where it goes: one of the customer's own saved addresses, or a new one (validated like the
     * address book; optionally saved with the order).
     *
     * @param  array<string, mixed>  $input
     * @return array{address: Address|null, data: array<string, mixed>, governorate_id: int, save: bool}
     */
    private function shipping(User $user, array $input): array
    {
        if (($input['address_id'] ?? null) !== null && $input['address_id'] !== '') {
            $address = is_numeric($input['address_id']) ? $user->addresses()->find((int) $input['address_id']) : null;
            if ($address === null) {
                throw CheckoutRejected::field('address_id', __('store.checkout.address_unknown'));
            }

            return [
                'address' => $address,
                'data' => [
                    'recipient_name' => $address->recipient_name,
                    'phone' => $address->phone,
                    'area' => $address->area,
                    'address_line' => $address->address_line,
                    'notes' => $address->notes,
                ],
                'governorate_id' => $address->governorate_id,
                'save' => false,
            ];
        }

        $data = Validator::make(SaveAddress::trimmed($input), [
            ...SaveAddress::rules(),
            'save_address' => ['sometimes', 'boolean'],
        ])->validate();

        $data['phone'] = IraqiPhone::normalize((string) $data['phone']) ?? $data['phone'];

        return [
            'address' => null,
            'data' => $data,
            'governorate_id' => (int) $data['governorate_id'],
            'save' => (bool) ($data['save_address'] ?? false),
        ];
    }

    /**
     * What changed between the page and now, per line (old → new) plus fee and total.
     *
     * @return array<string, mixed>
     */
    private function difference(Quote $shown, Quote $charged): array
    {
        $from = collect($shown->lines)->keyBy(fn (array $line): int => $line[0]);
        $to = collect($charged->lines)->keyBy(fn (array $line): int => $line[0]);
        $ids = $from->keys()->merge($to->keys())->unique()->sort()->values();
        $variants = ProductVariant::query()->whereKey($ids)->with('product')->get()->keyBy('id');
        $locale = app()->getLocale();

        $lines = [];
        foreach ($ids as $id) {
            $was = $from->get($id);
            $now = $to->get($id);
            if ($was === $now) {
                continue;
            }
            $variant = $variants->get($id);
            $lines[] = [
                'variant' => (int) $id,
                'name' => $variant === null ? '' : (string) $variant->product->getTranslation('name', $locale),
                'size' => $variant->size_ml ?? 0,
                'qtyFrom' => $was[1] ?? 0,
                'qtyTo' => $now[1] ?? 0,
                'priceFrom' => $was[2] ?? null,
                'priceTo' => $now[2] ?? null,
            ];
        }

        return [
            'lines' => $lines,
            'feeFrom' => $shown->fee,
            'feeTo' => $charged->fee,
            'totalFrom' => $shown->total,
            'totalTo' => $charged->total,
        ];
    }

    private function image(Product $product): ?string
    {
        $media = $product->getFirstMedia('gallery');

        return $media !== null && $media->hasGeneratedConversion('avif') ? $media->getPathRelativeToRoot('avif') : null;
    }
}
