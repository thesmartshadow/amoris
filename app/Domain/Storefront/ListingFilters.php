<?php

namespace App\Domain\Storefront;

use App\Domain\Search\ArabicNormalizer;
use App\Enums\Gender;
use App\Enums\ListingSort;
use Illuminate\Http\Request;

/**
 * A listing's state, read from the URL (the URL is the state: shareable, back button works).
 * Every value is whitelisted and capped; a bad value is dropped, never a 422 — shared links and
 * crawlers must not error. Lists travel comma-separated: `?brand=a,b&size=50,100`.
 */
final readonly class ListingFilters
{
    public const int MAX_BRANDS = 20;

    public const int MAX_SIZES = 10;

    public const int MAX_QUERY = 100;

    public const int MAX_PAGE = 500;

    /**
     * @param  list<string>  $brands
     * @param  list<int>  $sizes
     */
    public function __construct(
        public ListingSort $sort,
        public ?string $category = null,
        public array $brands = [],
        public ?int $min = null,
        public ?int $max = null,
        public array $sizes = [],
        public bool $inStock = false,
        public string $q = '',
        public int $page = 1,
        public ?Gender $gender = null,
    ) {}

    public static function fromRequest(Request $request, ListingSort $default, bool $search = false): self
    {
        $sort = ListingSort::tryFrom(self::string($request, 'sort') ?? '');
        if ($sort === null || ! in_array($sort, ListingSort::forListing($search), true)) {
            $sort = $default;
        }

        $min = self::int($request, 'min');
        $max = self::int($request, 'max');
        if ($min !== null && $max !== null && $min > $max) {
            [$min, $max] = [$max, $min];
        }

        $category = self::string($request, 'category');

        return new self(
            sort: $sort,
            category: $category !== null && self::isSlug($category) ? $category : null,
            brands: array_slice(array_values(array_unique(array_filter(self::list($request, 'brand'), self::isSlug(...)))), 0, self::MAX_BRANDS),
            min: $min,
            max: $max,
            sizes: array_slice(array_values(array_unique(array_map('intval', array_filter(
                self::list($request, 'size'),
                fn (string $size): bool => ctype_digit($size) && (int) $size > 0 && (int) $size <= 10000,
            )))), 0, self::MAX_SIZES),
            inStock: self::string($request, 'stock') === '1',
            q: mb_substr(trim(self::string($request, 'q') ?? ''), 0, self::MAX_QUERY),
            page: min(max(self::int($request, 'page') ?? 1, 1), self::MAX_PAGE),
            gender: Gender::tryFrom(self::string($request, 'gender') ?? ''),
        );
    }

    /** Anything that narrows the scope (not the sort, not the page). */
    public function isFiltered(): bool
    {
        return $this->category !== null || $this->brands !== [] || $this->min !== null || $this->max !== null
            || $this->sizes !== [] || $this->inStock || $this->gender !== null;
    }

    /**
     * The applied state for the page (the filter sheet starts from it).
     *
     * @return array{sort: string, gender: string|null, category: string|null, brands: list<string>, min: int|null, max: int|null, sizes: list<int>, inStock: bool, q: string}
     */
    public function toArray(): array
    {
        return [
            'sort' => $this->sort->value,
            'gender' => $this->gender?->value,
            'category' => $this->category,
            'brands' => $this->brands,
            'min' => $this->min,
            'max' => $this->max,
            'sizes' => $this->sizes,
            'inStock' => $this->inStock,
            'q' => $this->q,
        ];
    }

    /**
     * The sanitized state as a query string (page links carry only whitelisted values).
     *
     * @return array<string, string>
     */
    public function query(ListingSort $default): array
    {
        return array_filter([
            'q' => $this->q,
            'sort' => $this->sort === $default ? '' : $this->sort->value,
            'gender' => $this->gender->value ?? '',
            'category' => $this->category ?? '',
            'brand' => implode(',', $this->brands),
            'min' => $this->min === null ? '' : (string) $this->min,
            'max' => $this->max === null ? '' : (string) $this->max,
            'size' => implode(',', $this->sizes),
            'stock' => $this->inStock ? '1' : '',
        ], fn (string $value): bool => $value !== '');
    }

    private static function string(Request $request, string $key): ?string
    {
        $value = $request->query($key);

        return is_string($value) ? $value : null;
    }

    private static function int(Request $request, string $key): ?int
    {
        $value = self::string($request, $key);

        // Arabic-Indic (and Extended Arabic-Indic) digits typed into a shared link still count
        $value = $value === null ? null : ArabicNormalizer::normalize($value);

        return $value !== null && $value !== '' && ctype_digit($value) && strlen($value) <= 12 ? (int) $value : null;
    }

    /**
     * @return list<string>
     */
    private static function list(Request $request, string $key): array
    {
        $value = self::string($request, $key);

        return $value === null ? [] : array_values(array_filter(array_map('trim', explode(',', $value)), fn (string $part): bool => $part !== ''));
    }

    private static function isSlug(string $value): bool
    {
        return strlen($value) <= 160 && preg_match('/^[a-z0-9]+(-[a-z0-9]+)*$/', $value) === 1;
    }
}
