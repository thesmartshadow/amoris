<?php

namespace App\Domain\Storefront;

use App\Domain\Phone\IraqiPhone;
use App\Settings\StoreSettings;

/**
 * P09 SEO: schema.org JSON-LD for the store (DOMAIN §9 store settings: name, address, phones,
 * socials). The home page carries `Store` + `WebSite` (with the site search); product pages point
 * their offers' `seller` at the same `Store` node. Output is JSON with `<` hex-escaped, so
 * owner-entered text can never close the <script> it is printed in.
 */
final class StructuredData
{
    public function __construct(private StoreSettings $store, private StoreShell $shell) {}

    public function home(string $locale): string
    {
        $home = route('store.home', ['locale' => $locale]);
        $phones = $this->phones();
        $address = $this->localized($this->store->address, $locale);

        return self::encode([
            '@context' => 'https://schema.org',
            '@graph' => [
                array_filter([
                    '@type' => 'Store',
                    '@id' => $this->storeId($locale),
                    'name' => $this->name($locale),
                    'url' => $home,
                    'logo' => url('/icon-512.png'),
                    'image' => $this->shell->shareImage(),
                    'telephone' => $phones[0] ?? null,
                    'contactPoint' => array_map(fn (string $phone): array => [
                        '@type' => 'ContactPoint',
                        'telephone' => $phone,
                        'contactType' => 'customer service',
                        'areaServed' => 'IQ',
                        'availableLanguage' => ['ar', 'en'],
                    ], $phones),
                    'address' => $address !== null ? ['@type' => 'PostalAddress', 'streetAddress' => $address, 'addressCountry' => 'IQ'] : null,
                    'hasMap' => $this->store->map_url,
                    'sameAs' => array_values(array_filter($this->store->socials, fn (string $link): bool => str_starts_with($link, 'https://'))),
                    'currenciesAccepted' => 'IQD',
                    'paymentAccepted' => 'Cash',
                    'areaServed' => ['@type' => 'Country', 'name' => 'Iraq'],
                ], fn (mixed $value): bool => $value !== null && $value !== []),
                [
                    '@type' => 'WebSite',
                    '@id' => $home.'#website',
                    'url' => $home,
                    'name' => $this->name($locale),
                    'inLanguage' => $locale,
                    'publisher' => ['@id' => $this->storeId($locale)],
                    'potentialAction' => [
                        '@type' => 'SearchAction',
                        'target' => ['@type' => 'EntryPoint', 'urlTemplate' => route('store.search', ['locale' => $locale]).'?q={search_term_string}'],
                        'query-input' => 'required name=search_term_string',
                    ],
                ],
            ],
        ]);
    }

    /**
     * The seller of every offer (a reference to the home page's Store node, with its name).
     *
     * @return array{'@type': string, '@id': string, name: string}
     */
    public function seller(string $locale): array
    {
        return ['@type' => 'Store', '@id' => $this->storeId($locale), 'name' => $this->name($locale)];
    }

    /**
     * Store phones as E.164 (+9647XXXXXXXXX); anything that is not an Iraqi mobile is left out.
     *
     * @return list<string>
     */
    public function phones(): array
    {
        return array_values(array_filter(array_map(
            fn (string $phone): ?string => ($local = IraqiPhone::normalize($phone)) !== null ? '+964'.substr($local, 1) : null,
            $this->store->phones,
        )));
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public static function encode(array $data): string
    {
        return json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_THROW_ON_ERROR);
    }

    private function storeId(string $locale): string
    {
        return route('store.home', ['locale' => $locale]).'#store';
    }

    private function name(string $locale): string
    {
        return $this->localized($this->store->name, $locale) ?? (string) config('app.name');
    }

    /**
     * @param  array<string, mixed>  $values
     */
    private function localized(array $values, string $locale): ?string
    {
        $value = $values[$locale] ?? null;

        return is_string($value) && trim($value) !== '' ? trim($value) : null;
    }
}
