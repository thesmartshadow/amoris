<?php

namespace App\Enums;

use App\Enums\Concerns\HasAdminLabel;
use Filament\Support\Contracts\HasLabel;

/**
 * Home page blocks the owner shows, hides and reorders (spec §3 + the AMORIS Night scenes, DOMAIN.md §1).
 */
enum HomeSectionType: string implements HasLabel
{
    use HasAdminLabel;

    /** S0 preloader + S1 unboxing intro + S2 two worlds, or the static Two Boxes hero. */
    case Hero = 'hero';
    case Bestsellers = 'bestsellers';
    /** S3 scroll story: shoulder, base, notes. */
    case NightStory = 'night_story';
    /** S4 AMORIS Collection: house-line products on plinths. */
    case NightCollection = 'night_collection';
    case Exclusive = 'exclusive';
    case NewArrivals = 'new_arrivals';
    case Offers = 'offers';
    case Categories = 'categories';
    case Brands = 'brands';
    case CustomProducts = 'custom_products';

    /**
     * Scenes share the one WebGL canvas, so each exists at most once (partial unique index).
     */
    public function isScene(): bool
    {
        return in_array($this, [self::Hero, self::NightStory, self::NightCollection], true);
    }

    public function takesPickedProducts(): bool
    {
        return in_array($this, [self::NightCollection, self::Bestsellers, self::Exclusive, self::NewArrivals, self::Offers, self::CustomProducts], true);
    }

    /**
     * @return array<string, mixed>
     */
    public function defaultSettings(): array
    {
        return match ($this) {
            self::Hero => ['variant' => HeroVariant::Night->value, 'intro' => IntroMode::Full->value],
            self::NightStory => ['chapters' => ['shoulder', 'base', 'notes'], 'story_products' => ['men' => null, 'women' => null]],
            default => [],
        };
    }
}
