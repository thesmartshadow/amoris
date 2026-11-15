<?php

namespace App\Domain\Storefront;

use App\Enums\Gender;
use App\Enums\HeroVariant;
use App\Enums\HomeSectionType;
use App\Enums\IntroMode;
use App\Models\Banner;
use App\Models\Brand;
use App\Models\Category;
use App\Models\HomeSection;
use App\Models\Product;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;

/**
 * The home page from `home_sections` (spec §3, DOMAIN §1): visible sections in the owner's order;
 * a section that ends up with nothing to show is not sent at all (spec: no empty sections). Product
 * sections use the owner's picks (in pivot order) and fall back to the product flags when nothing
 * is picked; picks that are no longer visible drop out.
 *
 * @phpstan-import-type Card from StorefrontCatalog
 */
final class HomePage
{
    /** One row per rail (director r4: the film resumes within a swipe); "view all" goes to the P05 listing. */
    public const int RAIL_SIZE = 4;

    public function __construct(private StorefrontCatalog $catalog) {}

    /**
     * @return array{sections: list<array<string, mixed>>, banners: list<array<string, mixed>>}
     */
    public function build(string $locale): array
    {
        $sections = HomeSection::query()
            ->where('is_visible', true)
            ->orderBy('sort')
            ->orderBy('id')
            ->get();

        $built = [];

        foreach ($sections as $section) {
            $payload = $this->section($section, $locale);

            if ($payload !== null) {
                $built[] = ['id' => $section->id, 'type' => $section->type->value, ...$payload];
            }
        }

        return ['sections' => $built, 'banners' => $this->banners($locale)];
    }

    /**
     * @return array<string, mixed>|null null = nothing to show
     */
    private function section(HomeSection $section, string $locale): ?array
    {
        return match ($section->type) {
            HomeSectionType::Hero => [
                'variant' => (HeroVariant::tryFrom((string) ($section->settings['variant'] ?? '')) ?? HeroVariant::Night)->value,
                'intro' => (IntroMode::tryFrom((string) ($section->settings['intro'] ?? '')) ?? IntroMode::Full)->value,
            ],
            HomeSectionType::NightStory => $this->story($section, $locale),
            HomeSectionType::NightCollection => $this->products($section, $locale, null, 2, houseOnly: true),
            HomeSectionType::Bestsellers => $this->products($section, $locale, fn (Builder $q) => $q->where('products.is_bestseller', true)),
            HomeSectionType::Exclusive => $this->products($section, $locale, fn (Builder $q) => $q->where('products.is_exclusive', true)),
            HomeSectionType::NewArrivals => $this->products($section, $locale, fn (Builder $q) => $q->where('products.is_new', true)),
            HomeSectionType::Offers => $this->products($section, $locale, fn (Builder $q) => $q->whereHas(
                'variants',
                fn (Builder $variant) => $variant->where('is_active', true)->whereColumn('compare_at_price', '>', 'price'),
            )),
            HomeSectionType::CustomProducts => $this->products($section, $locale, null),
            HomeSectionType::Categories => $this->categories($section, $locale),
            HomeSectionType::Brands => $this->brands($section, $locale),
        };
    }

    /**
     * @param  (callable(Builder<Product>): mixed)|null  $fallback  flag rule when nothing is picked; null = picks only
     * @param  bool  $houseOnly  the AMORIS Collection (DOMAIN §1)
     * @return array<string, mixed>|null
     */
    private function products(HomeSection $section, string $locale, ?callable $fallback, int $limit = self::RAIL_SIZE, bool $houseOnly = false): ?array
    {
        $pickedIds = $section->products()->pluck('products.id')->all();

        $products = collect();

        if ($pickedIds !== []) {
            /** @var Collection<int, Product> $found */
            $found = $this->catalog->visible()
                ->whereKey($pickedIds)
                // A brand can lose its house flag after the pick: the Collection stays house-only.
                ->when($houseOnly, fn (Builder $query) => $query->whereHas('brand', fn (Builder $brand) => $brand->where('is_house', true)))
                ->get()
                ->keyBy('id');
            // The owner's order (pivot sort), minus picks that are no longer visible.
            $products = collect($pickedIds)->map(fn (int $id): ?Product => $found->get($id))->filter()->take($limit);
        }

        // Nothing picked, or every pick has gone (drafted, sold out, brand off): the flags.
        if ($products->isEmpty() && $fallback !== null) {
            $query = $this->catalog->visible();
            $fallback($query);
            $products = $this->catalog->ordered($query)->limit($limit)->get();
        }

        if ($products->isEmpty()) {
            return null;
        }

        return [...$this->texts($section, $locale), 'products' => $this->catalog->cards($products, $locale)];
    }

    /**
     * S3: chapters the owner kept; the notes come from each world's story product (house bottle by
     * default). The story is decoration around real product facts, so it renders with or without notes.
     *
     * @return array<string, mixed>
     */
    private function story(HomeSection $section, string $locale): array
    {
        $chapters = array_values(array_intersect(['shoulder', 'base', 'notes'], (array) ($section->settings['chapters'] ?? [])));
        $ids = array_filter((array) ($section->settings['story_products'] ?? []), is_int(...));
        $chosen = $ids === [] ? collect() : $this->catalog->visible()->whereKey(array_values($ids))->get()->keyBy('id');

        $notes = [];

        foreach ([Gender::Men, Gender::Women] as $gender) {
            $product = isset($ids[$gender->value]) ? $chosen->get($ids[$gender->value]) : null;
            $product ??= $this->catalog->visible()
                ->where('products.gender', $gender)
                ->whereHas('brand', fn (Builder $brand) => $brand->where('is_house', true))
                ->orderBy('products.id')
                ->first();

            $notes[$gender->value] = $product === null ? null : [
                'product' => $this->catalog->card($product, $locale),
                'top' => $product->notes('top', $locale),
                'heart' => $product->notes('heart', $locale),
                'base' => $product->notes('base', $locale),
            ];
        }

        return [...$this->texts($section, $locale), 'chapters' => $chapters === [] ? ['shoulder', 'base', 'notes'] : $chapters, 'notes' => $notes];
    }

    /**
     * Spec §3: men / women / unisex, then the owner's extra categories.
     *
     * @return array<string, mixed>
     */
    private function categories(HomeSection $section, string $locale): array
    {
        $items = array_map(fn (Gender $gender): array => [
            'label' => (string) __('store.collections.'.$gender->value),
            'href' => route('store.collection', ['locale' => $locale, 'gender' => $gender->value]),
            'gender' => $gender->value,
        ], Gender::cases());

        foreach (Category::query()->where('is_active', true)->whereNull('parent_id')->orderBy('sort')->orderBy('id')->get() as $category) {
            $items[] = [
                'label' => $category->getTranslation('name', $locale),
                'href' => route('store.category', ['locale' => $locale, 'category' => $category->slug]),
                'gender' => null,
            ];
        }

        return [...$this->texts($section, $locale), 'items' => $items];
    }

    /**
     * @return array<string, mixed>|null
     */
    private function brands(HomeSection $section, string $locale): ?array
    {
        $brands = Brand::query()
            ->where('is_active', true)
            ->whereHas('products', fn (Builder $product) => $product->where('is_active', true)->whereNotNull('published_at')->whereNotNull('price_from'))
            ->orderByDesc('is_house')
            ->orderBy('sort')
            ->orderBy('id')
            ->get();

        if ($brands->isEmpty()) {
            return null;
        }

        return [...$this->texts($section, $locale), 'items' => $brands->map(fn (Brand $brand): array => [
            'label' => $brand->getTranslation('name', $locale),
            'href' => route('store.brand', ['locale' => $locale, 'brand' => $brand->slug]),
        ])->values()->all()];
    }

    /**
     * Section heading: the owner's text when set, the default translation otherwise.
     *
     * @return array{title: string, subtitle: string|null}
     */
    private function texts(HomeSection $section, string $locale): array
    {
        $title = $section->getTranslation('title', $locale, false);
        $subtitle = $section->getTranslation('subtitle', $locale, false);

        return [
            'title' => is_string($title) && $title !== '' ? $title : (string) __('store.section.'.$section->type->value),
            'subtitle' => is_string($subtitle) && $subtitle !== '' ? $subtitle : null,
        ];
    }

    /**
     * Spec §3 "main image with title, text and button": the owner's active banners (responsive AVIF
     * only, never originals). A banner without a desktop image is skipped.
     *
     * @return list<array<string, mixed>>
     */
    private function banners(string $locale): array
    {
        /** @var list<array<string, mixed>> $banners */
        $banners = Banner::query()->with('media')->where('is_active', true)->orderBy('sort')->orderBy('id')->get()
            ->map(function (Banner $banner) use ($locale): ?array {
                $desktop = $banner->getFirstMedia('desktop');

                if ($desktop === null || ! $desktop->hasGeneratedConversion('avif')) {
                    return null;
                }

                $mobile = $banner->getFirstMedia('mobile');
                $mobile = $mobile !== null && $mobile->hasGeneratedConversion('avif') ? $mobile : null;

                return [
                    'id' => $banner->id,
                    'title' => $this->text($banner->getTranslation('title', $locale, false)),
                    'subtitle' => $this->text($banner->getTranslation('subtitle', $locale, false)),
                    'ctaLabel' => $this->text($banner->getTranslation('cta_label', $locale, false)),
                    'ctaUrl' => $banner->cta_url,
                    'desktop' => ['src' => $desktop->getUrl('avif'), 'srcset' => $desktop->getSrcset('avif')],
                    'mobile' => $mobile === null ? null : ['src' => $mobile->getUrl('avif'), 'srcset' => $mobile->getSrcset('avif')],
                ];
            })
            ->filter()
            ->values()
            ->all();

        return $banners;
    }

    private function text(mixed $value): ?string
    {
        return is_string($value) && trim($value) !== '' ? $value : null;
    }
}
