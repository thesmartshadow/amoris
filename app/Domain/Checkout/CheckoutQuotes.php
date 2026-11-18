<?php

namespace App\Domain\Checkout;

use App\Domain\Orders\RulesSnapshot;
use App\Models\Cart;
use App\Models\Governorate;
use App\Models\User;

/**
 * The signed quotes the checkout page shows, one per active governorate (P07 design §5): the cart
 * as priced now, the fee under the mode in force, the total. PlaceOrder builds the same quote from
 * the locked rows and compares.
 */
final class CheckoutQuotes
{
    public function __construct(private CartContents $contents) {}

    /**
     * @return array<int, string> governorate id => signed quote
     */
    public function for(User $user): array
    {
        $cart = Cart::query()->where('user_id', $user->id)->first();
        $priced = $cart === null ? [] : CartContents::priced($this->contents->lines($cart));
        $rules = RulesSnapshot::current();

        return Governorate::query()->where('is_active', true)->orderBy('sort')->orderBy('id')->get()
            ->mapWithKeys(fn (Governorate $governorate): array => [$governorate->id => self::quote($governorate, $priced, $rules)->sign()])
            ->all();
    }

    /**
     * @param  array<array{0: int, 1: int, 2: int}>  $priced
     */
    public static function quote(Governorate $governorate, array $priced, RulesSnapshot $rules): Quote
    {
        $subtotal = array_sum(array_map(fn (array $line): int => $line[1] * $line[2], $priced));
        $fee = DeliveryFee::for($rules, $governorate);

        return new Quote($governorate->id, array_values($priced), $fee, $subtotal + ($fee ?? 0));
    }
}
