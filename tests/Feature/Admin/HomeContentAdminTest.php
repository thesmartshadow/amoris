<?php

use App\Domain\Auth\AdminPermission;
use App\Enums\Gender;
use App\Enums\HomeSectionType;
use App\Enums\IntroMode;
use App\Filament\Resources\Banners\Pages\ManageBanners;
use App\Filament\Resources\HomeSections\Pages\CreateHomeSection;
use App\Filament\Resources\HomeSections\Pages\EditHomeSection;
use App\Filament\Resources\HomeSections\Pages\ListHomeSections;
use App\Models\Brand;
use App\Models\HomeSection;
use App\Models\Product;
use Database\Seeders\PermissionSeeder;
use Filament\Actions\Testing\TestAction;
use Filament\Forms\Components\Repeater;
use Livewire\Livewire;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
    Repeater::fake();
});

/**
 * Simple-repeater state for picked products, in order.
 *
 * @return list<array{product_id: int}>
 */
function picks(int ...$ids): array
{
    return array_map(fn (int $id): array => ['product_id' => $id], $ids);
}

test('home sections and banners need content.manage', function () {
    $this->actingAs(staffWith(), 'admin');
    $this->get(ListHomeSections::getUrl())->assertForbidden();
    $this->get(ManageBanners::getUrl())->assertForbidden();

    $this->actingAs(staffWith(AdminPermission::ContentManage), 'admin');
    $this->get(ListHomeSections::getUrl())->assertOk();
    $this->get(ManageBanners::getUrl())->assertOk();
});

test('the hero is created once, with its intro mode; a second hero is refused', function () {
    $this->actingAs(owner(), 'admin');

    Livewire::test(CreateHomeSection::class)
        ->fillForm(['type' => HomeSectionType::Hero->value, 'settings' => ['variant' => 'night', 'intro' => IntroMode::Short->value]])
        ->call('create')
        ->assertHasNoFormErrors();

    $hero = HomeSection::query()->where('type', HomeSectionType::Hero)->sole();
    expect($hero->settings)->toEqual(['variant' => 'night', 'intro' => 'short']);

    Livewire::test(CreateHomeSection::class)
        ->fillForm(['type' => HomeSectionType::Hero->value])
        ->call('create')
        ->assertHasFormErrors(['type']);

    Livewire::test(EditHomeSection::class, ['record' => $hero->id])
        ->assertSchemaStateSet(['settings.intro' => IntroMode::Short])
        ->fillForm(['settings' => ['variant' => 'night', 'intro' => IntroMode::Off->value], 'is_visible' => false])
        ->call('save')
        ->assertHasNoFormErrors();

    expect($hero->refresh()->settings['intro'])->toBe('off')->and($hero->is_visible)->toBeFalse();
});

test('the night story keeps its chapter order and story products of the right gender', function () {
    $this->actingAs(owner(), 'admin');
    $men = Product::factory()->forGender(Gender::Men)->create();
    $women = Product::factory()->forGender(Gender::Women)->create();

    Livewire::test(CreateHomeSection::class)
        ->fillForm(['type' => HomeSectionType::NightStory->value, 'settings' => [
            'chapters' => ['notes', 'shoulder'],
            'story_products' => ['men' => $women->id, 'women' => $women->id],
        ]])
        ->call('create')
        ->assertHasFormErrors(['settings.story_products.men']);

    Livewire::test(CreateHomeSection::class)
        ->fillForm(['type' => HomeSectionType::NightStory->value, 'settings' => [
            'chapters' => ['notes', 'shoulder'],
            'story_products' => ['men' => $men->id, 'women' => $women->id],
        ]])
        ->call('create')
        ->assertHasNoFormErrors();

    expect(HomeSection::query()->where('type', HomeSectionType::NightStory)->sole()->settings)
        ->toBe(['chapters' => ['shoulder', 'notes'], 'story_products' => ['men' => $men->id, 'women' => $women->id]]);
});

test('the AMORIS Collection takes house-brand products only', function () {
    $this->actingAs(owner(), 'admin');
    $house = Brand::factory()->house()->create();
    $houseMen = Product::factory()->forGender(Gender::Men)->create(['brand_id' => $house->id]);
    $houseWomen = Product::factory()->forGender(Gender::Women)->create(['brand_id' => $house->id]);
    $other = Product::factory()->create();

    Livewire::test(CreateHomeSection::class)
        ->fillForm(['type' => HomeSectionType::NightCollection->value, 'product_ids' => picks($houseMen->id, $other->id)])
        ->call('create')
        ->assertHasFormErrors(['product_ids']);
    expect(HomeSection::query()->count())->toBe(0);

    Livewire::test(CreateHomeSection::class)
        ->fillForm(['type' => HomeSectionType::NightCollection->value, 'product_ids' => picks($houseWomen->id, $houseMen->id)])
        ->call('create')
        ->assertHasNoFormErrors();

    expect(HomeSection::query()->sole()->products()->pluck('products.id')->all())->toBe([$houseWomen->id, $houseMen->id]);
});

test('hand-picked products keep the owner’s order and sections reorder by drag', function () {
    $this->actingAs(owner(), 'admin');
    [$a, $b, $c] = Product::factory()->count(3)->create()->all();
    $first = HomeSection::factory()->ofType(HomeSectionType::Bestsellers)->create(['sort' => 1]);
    $second = HomeSection::factory()->ofType(HomeSectionType::CustomProducts)->create(['sort' => 2]);

    Livewire::test(EditHomeSection::class, ['record' => $second->id])
        ->fillForm(['product_ids' => picks($c->id, $a->id, $b->id)])
        ->call('save')
        ->assertHasNoFormErrors();
    expect($second->products()->pluck('products.id')->all())->toBe([$c->id, $a->id, $b->id]);

    Livewire::test(ListHomeSections::class)->call('reorderTable', [(string) $second->id, (string) $first->id]);
    expect($second->refresh()->sort)->toBeLessThan($first->refresh()->sort);
});

test('staff with content.manage reorder; others cannot', function () {
    $section = HomeSection::factory()->create();

    expect(staffWith(AdminPermission::ContentManage)->can('reorder', HomeSection::class))->toBeTrue()
        ->and(staffWith()->can('reorder', HomeSection::class))->toBeFalse();
});

test('banner links must be relative or https', function () {
    $this->actingAs(owner(), 'admin');

    Livewire::test(ManageBanners::class)
        ->callAction(TestAction::make('create'), ['cta_url' => 'javascript:alert(1)'])
        ->assertHasFormErrors(['cta_url', 'desktop']);
});
