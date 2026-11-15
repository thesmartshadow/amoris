<?php

namespace App\Actions\Content;

use App\Domain\Content\InvalidHomeSection;
use App\Enums\Gender;
use App\Enums\HeroVariant;
use App\Enums\HomeSectionType;
use App\Enums\IntroMode;
use App\Models\Admin;
use App\Models\HomeSection;
use App\Models\Product;
use BackedEnum;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * Creates or updates a home section (content.manage). Settings are rebuilt per type from typed
 * inputs (never stored as posted), hand-picked products keep the owner's order, the three night
 * scenes exist once each, and the AMORIS Collection holds house-brand products only.
 */
final class SaveHomeSection
{
    public const int MAX_PICKS = 24;

    /** @var list<string> */
    public const array STORY_CHAPTERS = ['shoulder', 'base', 'notes'];

    /**
     * @param  array{type: HomeSectionType, title?: array<string, string|null>|null, subtitle?: array<string, string|null>|null, is_visible?: bool, sort?: int, settings?: array<string, mixed>}  $data
     * @param  list<int>  $productIds  in display order
     *
     * @throws InvalidHomeSection
     */
    public function __invoke(Admin $actor, ?HomeSection $section, array $data, array $productIds = []): HomeSection
    {
        Gate::forUser($actor)->authorize($section === null ? 'create' : 'update', $section ?? HomeSection::class);

        $type = $section->type ?? $data['type'];
        $productIds = array_values(array_unique(array_map('intval', $productIds)));

        if (! $type->takesPickedProducts()) {
            $productIds = [];
        }

        $this->checkPicks($type, $productIds);
        $settings = $this->settingsFor($type, $data['settings'] ?? []);

        try {
            return $this->save($section, $type, $data, $settings, $productIds);
        } catch (UniqueConstraintViolationException) {
            // Another admin created the same scene at the same moment (partial unique index).
            throw new InvalidHomeSection('type', __('admin.home.errors.scene_exists'));
        }
    }

    /**
     * @param  array<string, mixed>  $data
     * @param  array<string, mixed>  $settings
     * @param  list<int>  $productIds
     */
    private function save(?HomeSection $section, HomeSectionType $type, array $data, array $settings, array $productIds): HomeSection
    {
        return DB::transaction(function () use ($section, $type, $data, $settings, $productIds): HomeSection {
            if ($type->isScene() && HomeSection::query()->where('type', $type)->when($section, fn ($query) => $query->whereKeyNot($section?->id))->lockForUpdate()->exists()) {
                throw new InvalidHomeSection('type', __('admin.home.errors.scene_exists'));
            }

            $section ??= new HomeSection(['type' => $type]);
            $section->replaceTranslations('title', $this->translations($data['title'] ?? null));
            $section->replaceTranslations('subtitle', $this->translations($data['subtitle'] ?? null));
            $section->fill([
                'is_visible' => (bool) ($data['is_visible'] ?? true),
                'sort' => (int) ($data['sort'] ?? $section->sort ?? 0),
                'settings' => $settings,
            ])->save();

            $section->products()->sync(collect($productIds)->mapWithKeys(fn (int $id, int $index): array => [$id => ['sort' => $index]])->all());

            return $section;
        });
    }

    /**
     * @param  list<int>  $productIds
     */
    private function checkPicks(HomeSectionType $type, array $productIds): void
    {
        if (count($productIds) > self::MAX_PICKS) {
            throw new InvalidHomeSection('product_ids', __('admin.home.errors.too_many', ['max' => self::MAX_PICKS]));
        }

        $products = Product::query()->with('brand')->whereKey($productIds)->get();

        if ($products->count() !== count($productIds)) {
            throw new InvalidHomeSection('product_ids', __('admin.home.errors.unknown_product'));
        }

        if ($type === HomeSectionType::NightCollection) {
            if (count($productIds) > 2 || $products->contains(fn (Product $product): bool => ! $product->brand->is_house)) {
                throw new InvalidHomeSection('product_ids', __('admin.home.errors.house_only'));
            }
        }
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    private function settingsFor(HomeSectionType $type, array $input): array
    {
        return match ($type) {
            HomeSectionType::Hero => [
                'variant' => (HeroVariant::tryFrom($this->enumValue($input['variant'] ?? null)) ?? HeroVariant::Night)->value,
                'intro' => (IntroMode::tryFrom($this->enumValue($input['intro'] ?? null)) ?? IntroMode::Full)->value,
            ],
            HomeSectionType::NightStory => [
                'chapters' => $this->chapters($input['chapters'] ?? null),
                'story_products' => [
                    'men' => $this->storyProduct($input['story_products']['men'] ?? null, Gender::Men),
                    'women' => $this->storyProduct($input['story_products']['women'] ?? null, Gender::Women),
                ],
            ],
            default => [],
        };
    }

    /**
     * @return list<string>
     */
    private function chapters(mixed $chapters): array
    {
        $chosen = is_array($chapters) ? array_map('strval', $chapters) : self::STORY_CHAPTERS;
        // Keep the story's own order whatever order they were ticked in.
        $ordered = array_values(array_intersect(self::STORY_CHAPTERS, $chosen));

        if ($ordered === []) {
            throw new InvalidHomeSection('settings.chapters', __('admin.home.errors.no_chapter'));
        }

        return $ordered;
    }

    private function storyProduct(mixed $id, Gender $gender): ?int
    {
        if ($id === null || $id === '') {
            return null;
        }

        $product = Product::query()->whereKey((int) $id)->first();

        if ($product === null || $product->gender !== $gender) {
            throw new InvalidHomeSection("settings.story_products.{$gender->value}", __('admin.home.errors.story_product'));
        }

        return $product->id;
    }

    private function enumValue(mixed $value): string
    {
        return $value instanceof BackedEnum ? (string) $value->value : (is_string($value) ? $value : '');
    }

    /**
     * @param  array<string, string|null>|null  $value
     * @return array<string, string>
     */
    private function translations(?array $value): array
    {
        $clean = array_filter(
            array_intersect_key($value ?? [], array_flip(['ar', 'en'])),
            fn (?string $text): bool => $text !== null && trim($text) !== '',
        );

        return array_map(fn (?string $text): string => trim((string) $text), $clean);
    }
}
