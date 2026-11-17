<?php

namespace App\Domain\Storefront;

use App\Enums\Gender;

/**
 * What a listing page is about, fixed by its route (the filters narrow it further): all products,
 * a gender's collection, a brand, a category, offers or a search term.
 */
final readonly class ListingScope
{
    private function __construct(
        public string $kind,
        public ?Gender $gender = null,
        public ?int $brandId = null,
        public ?int $categoryId = null,
        public string $q = '',
    ) {}

    public static function all(): self
    {
        return new self('all');
    }

    public static function gender(Gender $gender): self
    {
        return new self('gender', gender: $gender);
    }

    public static function brand(int $brandId): self
    {
        return new self('brand', brandId: $brandId);
    }

    public static function category(int $categoryId): self
    {
        return new self('category', categoryId: $categoryId);
    }

    public static function offers(): self
    {
        return new self('offers');
    }

    public static function search(string $q): self
    {
        return new self('search', q: $q);
    }
}
