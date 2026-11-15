<?php

use App\Domain\Auth\AdminPermission;
use App\Enums\Gender;
use App\Enums\HomeSectionType;
use App\Models\Brand;
use App\Models\Governorate;
use App\Models\HomeSection;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\StockMovement;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

beforeEach(function () {
    // The demo catalog seeds in the local environment only (see the refusal tests below).
    $this->app['env'] = 'local';
    $this->seed();
});

test('every seeded variant has stock equal to the sum of its movements', function () {
    $sums = StockMovement::query()->selectRaw('variant_id, SUM(delta) AS total')->groupBy('variant_id')->pluck('total', 'variant_id');

    ProductVariant::query()->each(function (ProductVariant $variant) use ($sums) {
        expect((int) ($sums[$variant->id] ?? 0))->toBe($variant->stock);
    });
});

test('the sample catalog covers the cases the storefront must render', function () {
    expect(Brand::query()->count())->toBe(6)
        ->and(Product::query()->count())->toBe(30)
        ->and(Product::query()->where('gender', Gender::Men)->exists())->toBeTrue()
        ->and(Product::query()->where('gender', Gender::Women)->exists())->toBeTrue()
        ->and(Product::query()->where('gender', Gender::Unisex)->exists())->toBeTrue()
        ->and(Product::query()->where('in_stock', false)->exists())->toBeTrue()
        ->and(ProductVariant::query()->whereNotNull('compare_at_price')->exists())->toBeTrue()
        ->and(Product::query()->whereNotNull('notes_top')->exists())->toBeTrue()
        ->and(Product::query()->has('variants', '>=', 3)->exists())->toBeTrue();
});

test('Iraq\'s 19 governorates are seeded with the fee left to the owner', function () {
    expect(Governorate::query()->count())->toBe(19)
        ->and(Governorate::query()->whereNotNull('delivery_fee')->exists())->toBeFalse()
        ->and(Governorate::query()->where('slug', 'babil')->sole()->getTranslation('name', 'ar'))->toBe('بابل');
});

test('the home follows the default scene order with house bottles in the collection', function () {
    $types = HomeSection::query()->orderBy('sort')->pluck('type')->all();
    $collection = HomeSection::query()->where('type', HomeSectionType::NightCollection)->sole();

    expect($types)->toBe([
        HomeSectionType::Hero, HomeSectionType::Bestsellers, HomeSectionType::NightStory, HomeSectionType::NightCollection,
        HomeSectionType::Exclusive, HomeSectionType::NewArrivals, HomeSectionType::Offers,
    ])
        ->and($collection->products->map(fn (Product $product) => [$product->brand->is_house, $product->gender]))
        ->toEqual(collect([[true, Gender::Men], [true, Gender::Women]]));
});

test('the notes story points at the house bottles', function () {
    $story = HomeSection::query()->where('type', HomeSectionType::NightStory)->sole();
    $men = Product::query()->where('slug', 'amoris-homme')->sole();

    expect($story->settings['story_products']['men'])->toBe($men->id)
        ->and($story->settings['chapters'])->toBe(['shoulder', 'base', 'notes']);
});

test('every admin permission exists on the admin guard', function () {
    expect(Permission::query()->where('guard_name', 'admin')->pluck('name')->sort()->values()->all())
        ->toBe(collect(AdminPermission::cases())->map->value->sort()->values()->all());
});

test('seeding again changes nothing and keeps owner edits', function () {
    Governorate::query()->where('slug', 'baghdad')->update(['delivery_fee' => 5_000]);
    Role::findByName(AdminPermission::STAFF_ROLE, 'admin')->givePermissionTo(AdminPermission::PaymentsUpdate->value);
    $counts = [Product::query()->count(), ProductVariant::query()->count(), StockMovement::query()->count(), HomeSection::query()->count()];

    $this->seed();

    expect([Product::query()->count(), ProductVariant::query()->count(), StockMovement::query()->count(), HomeSection::query()->count()])->toBe($counts)
        ->and(Governorate::query()->where('slug', 'baghdad')->value('delivery_fee'))->toBe(5_000)
        ->and(Role::findByName(AdminPermission::STAFF_ROLE, 'admin')->hasPermissionTo(AdminPermission::PaymentsUpdate->value))->toBeTrue();
});
