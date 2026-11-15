<?php

namespace App\Settings;

use Spatie\LaravelSettings\Settings;

class CatalogSettings extends Settings
{
    // D10.
    public bool $show_out_of_stock;

    public bool $out_of_stock_last;

    public int $similar_products_count;

    public static function group(): string
    {
        return 'catalog';
    }
}
