<?php

namespace App\Domain\Checkout;

use App\Domain\Orders\RulesSnapshot;
use App\Enums\DeliveryFeeMode;
use App\Models\Governorate;

/**
 * The delivery fee by the mode in force (DOMAIN §4): null = "confirmed by phone" (the total then
 * excludes it and staff set it later with SetDeliveryFee).
 */
final class DeliveryFee
{
    public static function for(RulesSnapshot $rules, Governorate $governorate): ?int
    {
        return match ($rules->deliveryFeeMode) {
            DeliveryFeeMode::PerGovernorate => $governorate->delivery_fee,
            DeliveryFeeMode::Flat => $rules->flatFee,
            DeliveryFeeMode::OnCall => null,
        };
    }
}
