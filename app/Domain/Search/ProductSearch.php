<?php

namespace App\Domain\Search;

use App\Models\Product;
use Illuminate\Database\Eloquent\Builder;

/**
 * Product search (DOMAIN §5): the query is normalized like `search_text` (ArabicNormalizer), split
 * into words, and every word must match — as a substring, or by trigram word similarity (`<%`,
 * typos) for words of 3+ characters; shorter words match a word start. Ranking: an exact brand /
 * product name > a name that starts with the query > a name word that starts with it > the rest,
 * then word similarity. Both `LIKE '%…%'` and `<%` use the trigram GIN index.
 */
final class ProductSearch
{
    public const int MAX_WORDS = 6;

    public static function term(string $raw): string
    {
        return ArabicNormalizer::normalize($raw);
    }

    /**
     * @param  Builder<Product>  $query
     */
    public static function constrain(Builder $query, string $term): void
    {
        $words = array_slice(array_values(array_filter(explode(' ', $term), fn (string $w): bool => $w !== '')), 0, self::MAX_WORDS);

        if ($words === []) {
            $query->whereRaw('false');

            return;
        }

        foreach ($words as $word) {
            $like = self::escapeLike($word);

            if (mb_strlen($word) < 3) {
                $query->whereRaw("(' ' || products.search_text) LIKE ?", ['% '.$like.'%']);

                continue;
            }

            $query->where(fn (Builder $match) => $match
                ->whereRaw('products.search_text LIKE ?', ['%'.$like.'%'])
                ->orWhereRaw('? <% products.search_text', [$word]));
        }
    }

    /**
     * @param  Builder<Product>  $query
     */
    public static function orderByRelevance(Builder $query, string $term): void
    {
        $like = self::escapeLike($term);

        $query
            ->orderByRaw(
                "CASE WHEN (' | ' || products.search_names || ' | ') LIKE ? THEN 0 WHEN (' | ' || products.search_names) LIKE ? THEN 1 WHEN (' ' || products.search_names) LIKE ? THEN 2 ELSE 3 END",
                ['% | '.$like.' | %', '% | '.$like.'%', '% '.$like.'%'],
            )
            ->orderByRaw('word_similarity(?, products.search_text) DESC', [$term]);
    }

    public static function escapeLike(string $value): string
    {
        return str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $value);
    }
}
