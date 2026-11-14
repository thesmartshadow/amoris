<?php

namespace App\Domain\Orders;

use App\Settings\OrderSettings;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

/**
 * Order numbers (DOMAIN.md D4): `{prefix}[-{year}]-{sequence}`, e.g. AM-2026-000123.
 * The sequence part comes from the PostgreSQL sequence `order_number_seq` (never max()+1), never
 * resets and may have gaps. The year is the placement date in the store's timezone (Asia/Baghdad).
 * Format settings affect new orders only: the number is stored as text.
 */
final class OrderNumberGenerator
{
    public function __construct(private OrderSettings $settings) {}

    public function next(CarbonInterface $placedAt): string
    {
        return $this->format((int) DB::scalar("SELECT nextval('order_number_seq')"), $placedAt);
    }

    public function format(int $sequence, CarbonInterface $placedAt): string
    {
        $parts = [$this->settings->number_prefix];

        if ($this->settings->include_year) {
            $parts[] = $placedAt->copy()->setTimezone((string) config('amoris.timezone'))->format('Y');
        }

        $parts[] = str_pad((string) $sequence, $this->settings->padding, '0', STR_PAD_LEFT);

        return implode('-', $parts);
    }
}
