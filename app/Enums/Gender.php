<?php

namespace App\Enums;

/**
 * Drives the storefront colour coding (navy / wine / ink + foil).
 */
enum Gender: string
{
    case Men = 'men';
    case Women = 'women';
    case Unisex = 'unisex';
}
