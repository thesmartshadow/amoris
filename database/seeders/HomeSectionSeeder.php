<?php

namespace Database\Seeders;

use App\Enums\HomeSectionType;
use App\Models\HomeSection;
use Illuminate\Database\Seeder;

/**
 * The default home order from DOMAIN.md §1: a spec §3 product section one swipe after the hero.
 * Runs only on an empty table so the owner's arrangement is never overwritten.
 */
class HomeSectionSeeder extends Seeder
{
    /** @var list<array{0: HomeSectionType, 1: array{ar: string, en: string}|null}> */
    public const array DEFAULT_ORDER = [
        [HomeSectionType::Hero, null],
        [HomeSectionType::Bestsellers, ['ar' => 'الأكثر مبيعاً', 'en' => 'Bestsellers']],
        [HomeSectionType::NightStory, null],
        [HomeSectionType::NightCollection, ['ar' => 'مجموعة أموريس', 'en' => 'The AMORIS Collection']],
        [HomeSectionType::Exclusive, ['ar' => 'العطور الحصرية', 'en' => 'Exclusives']],
        [HomeSectionType::NewArrivals, ['ar' => 'وصل حديثاً', 'en' => 'New arrivals']],
        [HomeSectionType::Offers, ['ar' => 'العروض والتخفيضات', 'en' => 'Offers']],
    ];

    public function run(): void
    {
        if (HomeSection::query()->exists()) {
            return;
        }

        foreach (self::DEFAULT_ORDER as $sort => [$type, $title]) {
            HomeSection::query()->create([
                'type' => $type,
                'title' => $title,
                'is_visible' => true,
                'sort' => $sort,
                'settings' => $type->defaultSettings(),
            ]);
        }
    }
}
