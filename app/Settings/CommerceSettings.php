<?php

namespace App\Settings;

use App\Enums\StockDeductionMode;
use Spatie\LaravelSettings\Settings;

class CommerceSettings extends Settings
{
    // When stock leaves the shelf (D1). Snapshotted onto each order.
    public StockDeductionMode $stock_deduction;

    // Cart + checkout line cap, 1–99 (D3).
    public int $max_qty_per_line;

    // Dashboard low-stock widget threshold.
    public int $low_stock_threshold;

    public static function group(): string
    {
        return 'commerce';
    }
}
