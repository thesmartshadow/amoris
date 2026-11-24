<?php

namespace App\Domain\Seo;

use App\Domain\Storefront\StorefrontCatalog;
use App\Domain\Storefront\StoreShell;
use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Settings\DisplaySettings;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * P09 SEO: /sitemap.xml — every indexable store page in both languages, each with its hreflang
 * alternates (ar, en, x-default = the owner's default language) and `lastmod`. Products: every
 * product on sale (sold-out ones too: their page stays up and says so). Listing pages without
 * filters or sort only (filtered views are noindex). Policies only in the languages they are
 * written in. Cached under a fingerprint of the catalog and settings, so a save shows up at once.
 * URLs use APP_URL (one cached copy whatever Host header a request carries).
 */
final class Sitemap
{
    public function __construct(
        private StorefrontCatalog $catalog,
        private StoreShell $shell,
        private DisplaySettings $display,
    ) {}

    public function xml(): string
    {
        return Cache::remember('seo:sitemap:'.$this->fingerprint(), now()->addDay(), fn (): string => $this->build());
    }

    /**
     * @return list<array{path: string, lastmod: CarbonInterface|null, locales: list<string>}>
     */
    public function entries(): array
    {
        /** @var list<string> $locales */
        $locales = config('app.supported_locales');
        $products = $this->catalog->visible(withSoldOut: true)->orderBy('products.id')->get(['products.id', 'products.slug', 'products.updated_at', 'products.brand_id']);
        $latest = $products->max('updated_at');
        $latest = $latest instanceof CarbonInterface ? $latest : null;

        /** @var list<array{path: string, lastmod: CarbonInterface|null, locales: list<string>}> $entries */
        $entries = [];
        /** @param list<string>|null $only */
        $add = function (string $path, ?CarbonInterface $lastmod = null, ?array $only = null) use (&$entries, $locales, $latest): void {
            $entries[] = ['path' => $path, 'lastmod' => $lastmod ?? $latest, 'locales' => array_values($only ?? $locales)];
        };

        $add('');
        foreach (['men', 'women', 'unisex'] as $gender) {
            $add("collections/{$gender}");
        }
        $add('products');
        $add('offers');
        $add('brands');

        foreach (Brand::query()->where('is_active', true)->whereIn('id', $products->pluck('brand_id')->unique())->orderBy('id')->get(['slug', 'updated_at']) as $brand) {
            $add("brands/{$brand->slug}", $brand->updated_at);
        }
        foreach (Category::query()->where('is_active', true)->orderBy('id')->get(['slug', 'updated_at']) as $category) {
            $add("categories/{$category->slug}", $category->updated_at);
        }
        foreach ($products as $product) {
            $add("products/{$product->slug}", $product->updated_at);
        }
        foreach (StoreShell::POLICIES as $policy) {
            $written = array_values(array_filter($locales, fn (string $locale): bool => $this->shell->policy($policy, $locale) !== null));
            if ($written !== []) {
                $add("policies/{$policy}", null, $written);
            }
        }

        return $entries;
    }

    private function build(): string
    {
        $default = $this->display->default_locale->value;
        // the configured address, never the request's Host header (re-audit R3: a per-host copy
        // in the cache for every invented subdomain)
        $base = rtrim((string) config('app.url'), '/');
        $out = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'];

        foreach ($this->entries() as $entry) {
            /** @var array<string, string> $urls */
            $urls = [];
            foreach ($entry['locales'] as $locale) {
                $urls[$locale] = $base.'/'.rtrim($locale.'/'.$entry['path'], '/');
            }
            $urls['x-default'] = $urls[$default] ?? $urls[$entry['locales'][0]];

            foreach ($entry['locales'] as $locale) {
                $out[] = '<url><loc>'.e($urls[$locale]).'</loc>'
                    .($entry['lastmod'] !== null ? '<lastmod>'.$entry['lastmod']->toAtomString().'</lastmod>' : '');
                foreach ($urls as $hreflang => $href) {
                    $out[] = '<xhtml:link rel="alternate" hreflang="'.$hreflang.'" href="'.e($href).'"/>';
                }
                $out[] = '</url>';
            }
        }

        $out[] = '</urlset>';

        return implode("\n", $out)."\n";
    }

    private function fingerprint(): string
    {
        $parts = [(string) config('app.url'), $this->display->default_locale->value];
        foreach (['products', 'brands', 'categories', 'product_variants'] as $table) {
            $row = DB::table($table)->selectRaw('count(*) as c, max(updated_at) as m')->first();
            $parts[] = $table.':'.($row->c ?? 0).':'.($row->m ?? '');
        }
        $parts[] = 'settings:'.DB::table('settings')->max('updated_at');

        return hash('xxh128', implode('|', $parts));
    }
}
