<?php

namespace App\Models\Concerns;

use App\Domain\Phone\IraqiPhone;
use Illuminate\Database\Eloquent\Casts\Attribute;

/**
 * Stores `phone` in the canonical 07XXXXXXXXX form. Invalid input is kept as typed so the
 * database CHECK rejects it loudly (validation happens in form requests first).
 */
trait NormalizesIraqiPhone
{
    /**
     * @return Attribute<string|null, string|null>
     */
    protected function phone(): Attribute
    {
        return Attribute::make(
            set: fn (?string $value) => $value === null || $value === '' ? null : (IraqiPhone::normalize($value) ?? $value),
        );
    }
}
