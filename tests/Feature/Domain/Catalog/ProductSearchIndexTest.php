<?php

use App\Domain\Search\ArabicNormalizer;
use App\Models\Brand;
use App\Models\Product;
use App\Models\ProductVariant;

it('indexes names, brand, family and notes in normalized form', function () {
    $brand = Brand::factory()->create(['name' => ['ar' => 'أموريس', 'en' => 'AMORIS']]);
    $product = Product::factory()->for($brand)
        ->withNotes(['ar' => ['بَرْغَموت'], 'en' => ['Bergamot']], ['ar' => ['ورد'], 'en' => ['Rose']], ['ar' => ['عُود'], 'en' => ['Oud']])
        ->create(['name' => ['ar' => 'ليلة أميرة', 'en' => 'Princess Night'], 'fragrance_family' => ['ar' => 'شرقية', 'en' => 'Oriental']]);

    expect($product->refresh()->search_text)
        ->toContain('اموريس', 'amoris', 'ليله اميره', 'princess night', 'شرقيه', 'برغموت', 'oud');
});

it('reindexes products when their brand is renamed', function () {
    $product = Product::factory()->create();

    $product->brand->update(['name' => ['ar' => 'لطافة', 'en' => 'Lattafa']]);

    expect($product->refresh()->search_text)->toContain('لطافه', 'lattafa');
});

it('reindexes the product when a variant is added or its sku changes', function () {
    $variant = ProductVariant::factory()->create(['sku' => 'AM-OUD-50']);
    expect($variant->product->refresh()->search_text)->toContain('am-oud-50');

    $variant->update(['sku' => 'AM-OUD-100']);
    expect($variant->product->refresh()->search_text)->toContain('am-oud-100')->not->toContain('am-oud-50');
});

it('finds a product by a differently spelled Arabic query through the trigram index', function () {
    Product::factory()->create(['name' => ['ar' => 'أمِيرة العَرب', 'en' => 'Arab Princess']]);
    Product::factory()->create(['name' => ['ar' => 'مسك أبيض', 'en' => 'White Musk']]);

    $query = ArabicNormalizer::normalize('اميره');
    $found = Product::query()->whereRaw('search_text ILIKE ?', ['%'.$query.'%'])->get();

    expect($found)->toHaveCount(1)
        ->and($found->first()?->getTranslation('name', 'en'))->toBe('Arab Princess');
});

it('does not rebuild the index when only a flag changes', function () {
    $product = Product::factory()->create();
    Product::query()->whereKey($product->id)->update(['search_text' => 'sentinel']);

    $product->refresh()->update(['is_bestseller' => true]);

    expect($product->refresh()->search_text)->toBe('sentinel');
});
