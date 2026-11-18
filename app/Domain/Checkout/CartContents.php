<?php

namespace App\Domain\Checkout;

use App\Models\Cart;
use App\Models\CartItem;
use App\Models\ProductVariant;
use App\Settings\CommerceSettings;
use Illuminate\Support\Facades\DB;

/**
 * A cart's lines with the current state of each size (P07). Read-only and unlocked: the cart page,
 * the drawer and the checkout page use it; PlaceOrder re-reads the same states under lock with
 * `states()` after taking its row locks.
 *
 * @phpstan-type Line array{item: CartItem, state: LineState|null, problem: LineProblem|null, variant: ProductVariant|null}
 */
final class CartContents
{
    public function __construct(private CommerceSettings $commerce) {}

    /**
     * @return list<Line>
     */
    public function lines(Cart $cart): array
    {
        $items = CartItem::query()->where('cart_id', $cart->id)->orderBy('id')->get();
        $variants = ProductVariant::query()->whereKey($items->pluck('variant_id'))
            ->with(['product' => fn ($q) => $q->with(['brand', 'media'])])
            ->get()->keyBy('id');
        $states = self::states($items->pluck('variant_id')->all());

        return array_values($items->map(fn (CartItem $item): array => [
            'item' => $item,
            'state' => $states[$item->variant_id] ?? null,
            'variant' => $variants->get($item->variant_id),
            'problem' => LineProblem::of($states[$item->variant_id] ?? null, $item->qty, $this->commerce->max_qty_per_line, $item->price_seen),
        ])->all());
    }

    /**
     * Current state of these sizes: on sale = size, product (published) and brand all active.
     * One query; PlaceOrder calls it after locking the product and variant rows, so the values it
     * reads cannot change before its commit.
     *
     * @param  array<array-key, mixed>  $variantIds
     * @return array<int, LineState>
     */
    public static function states(array $variantIds): array
    {
        $variantIds = array_values(array_map(fn (mixed $id): int => (int) $id, $variantIds));

        if ($variantIds === []) {
            return [];
        }

        return DB::table('product_variants as v')
            ->join('products as p', 'p.id', '=', 'v.product_id')
            ->join('brands as b', 'b.id', '=', 'p.brand_id')
            ->whereIn('v.id', $variantIds)
            ->get(['v.id', 'v.stock', 'v.price', 'v.compare_at_price', 'v.is_active as variant_active', 'p.is_active as product_active', 'p.published_at', 'b.is_active as brand_active'])
            ->mapWithKeys(fn (object $row): array => [(int) $row->id => new LineState(
                variantId: (int) $row->id,
                onSale: (bool) $row->variant_active && (bool) $row->product_active && $row->published_at !== null && (bool) $row->brand_active,
                stock: (int) $row->stock,
                price: (int) $row->price,
                compareAtPrice: $row->compare_at_price === null ? null : (int) $row->compare_at_price,
            )])
            ->all();
    }

    /**
     * The lines as priced right now: [variant id, qty, unit price], sorted by variant id (the
     * quote's canonical form). A size that is gone prices at 0 (its line blocks the order anyway).
     *
     * @param  list<Line>  $lines
     * @return list<array{0: int, 1: int, 2: int}>
     */
    public static function priced(array $lines): array
    {
        $priced = array_map(fn (array $line): array => [
            $line['item']->variant_id,
            $line['item']->qty,
            $line['state']->price ?? 0,
        ], $lines);
        usort($priced, fn (array $a, array $b): int => $a[0] <=> $b[0]);

        return $priced;
    }
}
