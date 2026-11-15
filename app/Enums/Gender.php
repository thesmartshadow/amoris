<?php

namespace App\Enums;

use App\Enums\Concerns\HasAdminLabel;
use Filament\Support\Contracts\HasLabel;

/**
 * Drives the storefront colour coding (navy / wine / ink + foil).
 */
enum Gender: string implements HasLabel
{
    use HasAdminLabel;

    case Men = 'men';
    case Women = 'women';
    case Unisex = 'unisex';
}
