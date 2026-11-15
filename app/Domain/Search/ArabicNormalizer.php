<?php

namespace App\Domain\Search;

/**
 * Search normalization (DOMAIN.md §5), applied to both the stored `search_text` and the query.
 * Idempotent: normalize(normalize(x)) === normalize(x).
 */
final class ArabicNormalizer
{
    /**
     * Single-character replacements. Kurdish/Persian yeh (ی) and keheh (ک) are included because
     * Iraqi Kurdish keyboards produce them for the Arabic letters.
     *
     * @var array<string, string>
     */
    private const array MAP = [
        'أ' => 'ا', 'إ' => 'ا', 'آ' => 'ا', 'ٱ' => 'ا',
        'ة' => 'ه',
        'ى' => 'ي', 'ئ' => 'ي', 'ی' => 'ي',
        'ؤ' => 'و',
        'ک' => 'ك',
        '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4',
        '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9',
        '۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4',
        '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9',
    ];

    /** Tashkeel (harakat, tanween, shadda, sukun, Quranic marks), superscript alef, tatweel. */
    private const string STRIP = '/[\x{064B}-\x{065F}\x{0670}\x{06D6}-\x{06ED}\x{0640}]/u';

    public static function normalize(string $text): string
    {
        $text = (string) preg_replace(self::STRIP, '', $text);
        $text = strtr($text, self::MAP);
        $text = mb_strtolower($text, 'UTF-8');

        return trim((string) preg_replace('/\s+/u', ' ', $text));
    }
}
