<?php

namespace App\Enums;

/**
 * Storefront listing order (DOMAIN §5). `Relevance` only exists on search results. The URL carries
 * the value; anything else falls back to the page's default (never raw SQL).
 */
enum ListingSort: string
{
    case Featured = 'featured';
    case Newest = 'newest';
    case PriceAsc = 'price_asc';
    case PriceDesc = 'price_desc';
    case Bestsellers = 'bestsellers';
    case Relevance = 'relevance';

    /**
     * @return list<self>
     */
    public static function forListing(bool $search): array
    {
        $cases = [self::Featured, self::Newest, self::PriceAsc, self::PriceDesc, self::Bestsellers];

        return $search ? [self::Relevance, ...$cases] : $cases;
    }
}
