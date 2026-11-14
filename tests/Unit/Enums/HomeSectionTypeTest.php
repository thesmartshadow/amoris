<?php

use App\Enums\HomeSectionType;

test('only the cinematic scenes are singletons', function () {
    $scenes = array_values(array_filter(HomeSectionType::cases(), fn (HomeSectionType $type) => $type->isScene()));

    expect($scenes)->toBe([HomeSectionType::Hero, HomeSectionType::NightStory, HomeSectionType::NightCollection]);
});

test('the night hero carries the unboxing intro and the two worlds in one block', function () {
    expect(HomeSectionType::Hero->defaultSettings())->toBe(['variant' => 'night', 'intro' => 'full']);
});

test('the notes story defaults to all three chapters with no story products picked', function () {
    expect(HomeSectionType::NightStory->defaultSettings())->toBe([
        'chapters' => ['shoulder', 'base', 'notes'],
        'story_products' => ['men' => null, 'women' => null],
    ]);
});

test('only the collection and manual sections take hand-picked products', function () {
    $picked = array_values(array_filter(HomeSectionType::cases(), fn (HomeSectionType $type) => $type->takesPickedProducts()));

    expect($picked)->toBe([HomeSectionType::Bestsellers, HomeSectionType::NightCollection, HomeSectionType::Exclusive, HomeSectionType::NewArrivals, HomeSectionType::Offers, HomeSectionType::CustomProducts]);
});
