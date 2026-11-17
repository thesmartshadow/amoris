<?php

use App\Enums\Gender;
use App\Enums\HomeSectionType;
use App\Enums\MotionLevel;
use App\Models\Brand;
use App\Models\HomeSection;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Settings\CatalogSettings;
use App\Settings\ExperienceSettings;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();
});

/**
 * A product the storefront may show: active, published, active brand, one active size in stock.
 *
 * @param  array<string, mixed>  $attributes
 */
function sellable(array $attributes = [], int $stock = 5, ?Brand $brand = null, ?int $comparePercent = null): Product
{
    $variant = ProductVariant::factory()->withStock($stock);

    return Product::factory()
        ->for($brand ?? Brand::factory())
        ->has($comparePercent === null ? $variant : $variant->discounted($comparePercent), 'variants')
        ->create($attributes)
        ->refresh();
}

function section(HomeSectionType $type, int $sort, array $attributes = [], array $picks = []): HomeSection
{
    $section = HomeSection::factory()->ofType($type)->create(['sort' => $sort, 'title' => null, ...$attributes]);
    $section->products()->sync(collect($picks)->mapWithKeys(fn (Product $product, int $i) => [$product->id => ['sort' => $i]])->all());

    return $section;
}

test('visible sections come in the owner order; hidden ones are not sent', function () {
    sellable(['is_bestseller' => true]);
    sellable(['is_new' => true]);
    section(HomeSectionType::NewArrivals, 3);
    section(HomeSectionType::Hero, 1, ['settings' => ['variant' => 'night', 'intro' => 'short']]);
    section(HomeSectionType::Bestsellers, 2);
    section(HomeSectionType::Exclusive, 0, ['is_visible' => false]);

    $this->get('/ar')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('store/home')
        ->has('sections', 3)
        ->where('sections.0.type', 'hero')
        ->where('sections.0.variant', 'night')
        ->where('sections.0.intro', 'short')
        ->where('sections.1.type', 'bestsellers')
        ->where('sections.1.title', 'الأكثر مبيعاً')
        ->where('sections.2.type', 'new_arrivals'));
});

test('a product section with nothing visible is not rendered', function () {
    $house = Brand::factory()->house()->create();
    sellable(['is_bestseller' => true, 'is_active' => false]);
    sellable(['is_bestseller' => true], brand: Brand::factory()->inactive()->create());
    $noSize = Product::factory()->create(['is_bestseller' => true]);
    ProductVariant::factory()->inactive()->withStock(5)->for($noSize)->create();
    $draftPick = sellable(['is_active' => false]);

    section(HomeSectionType::Bestsellers, 1);
    section(HomeSectionType::Exclusive, 2);
    section(HomeSectionType::CustomProducts, 3, picks: [$draftPick]);
    section(HomeSectionType::NightCollection, 4);
    section(HomeSectionType::Offers, 5);

    $this->get('/en')->assertInertia(fn (Assert $page) => $page->has('sections', 0));
    expect($house->exists)->toBeTrue();
});

test('empty picks fall back to the product flags; offers are sizes priced under their compare-at price', function () {
    $best = sellable(['is_bestseller' => true]);
    $exclusive = sellable(['is_exclusive' => true]);
    $onOffer = sellable(comparePercent: 20);
    sellable();

    section(HomeSectionType::Bestsellers, 1);
    section(HomeSectionType::Exclusive, 2);
    section(HomeSectionType::Offers, 3);

    $this->get('/en')->assertInertia(fn (Assert $page) => $page
        ->has('sections', 3)
        ->where('sections.0.products.0.id', $best->id)
        ->has('sections.0.products', 1)
        ->where('sections.1.products.0.id', $exclusive->id)
        ->where('sections.2.products.0.id', $onOffer->id)
        ->has('sections.2.products', 1)
        ->where('sections.2.products.0.sizes.0.compareAt', fn ($value) => $value > $onOffer->variants->first()->price));
});

test('picks keep the owner order, drop products that are no longer visible and override the flags', function () {
    $a = sellable();
    $b = sellable();
    $gone = sellable();
    $c = sellable(['is_bestseller' => true]);
    section(HomeSectionType::Bestsellers, 1, ['title' => ['ar' => 'اختيارنا', 'en' => 'Our picks']], picks: [$b, $gone, $a]);
    $gone->update(['is_active' => false]);

    $this->get('/en')->assertInertia(fn (Assert $page) => $page
        ->where('sections.0.title', 'Our picks')
        ->has('sections.0.products', 2)
        ->where('sections.0.products.0.id', $b->id)
        ->where('sections.0.products.1.id', $a->id));
    expect($c->is_bestseller)->toBeTrue();
});

test('the AMORIS Collection shows house products only', function () {
    $house = Brand::factory()->house()->create();
    $men = sellable(['gender' => Gender::Men], brand: $house);
    $other = sellable(['gender' => Gender::Women]);
    section(HomeSectionType::NightCollection, 1, picks: [$men, $other]);

    $this->get('/ar')->assertInertia(fn (Assert $page) => $page
        ->has('sections.0.products', 1)
        ->where('sections.0.products.0.id', $men->id)
        ->where('sections.0.products.0.house', true));
});

test('cards carry what the card draws: sizes, prices, stock, link; never raw prices from elsewhere', function () {
    $product = sellable(['is_bestseller' => true, 'name' => ['ar' => 'عطر', 'en' => 'Scent']], stock: 0);
    section(HomeSectionType::Bestsellers, 1);

    $this->get('/ar')->assertInertia(fn (Assert $page) => $page
        ->where('sections.0.products.0.name', 'عطر')
        ->where('sections.0.products.0.inStock', false)
        ->where('sections.0.products.0.sizes.0.inStock', false)
        ->where('sections.0.products.0.sizes.0.price', $product->variants->first()->price)
        ->where('sections.0.products.0.concentration', 'Eau de Parfum')
        ->where('sections.0.products.0.href', url('/ar/products/'.$product->slug))
        ->where('sections.0.products.0.image', null));
});

test('sold-out products follow the catalog settings', function () {
    $soldOut = sellable(['is_new' => true, 'published_at' => now()], stock: 0);
    $inStock = sellable(['is_new' => true, 'published_at' => now()->subDay()]);
    section(HomeSectionType::NewArrivals, 1);

    // default: shown, last
    $this->get('/en')->assertInertia(fn (Assert $page) => $page
        ->where('sections.0.products.0.id', $inStock->id)
        ->where('sections.0.products.1.id', $soldOut->id));

    $settings = app(CatalogSettings::class);
    $settings->show_out_of_stock = false;
    $settings->save();

    $this->get('/en')->assertInertia(fn (Assert $page) => $page
        ->has('sections.0.products', 1)
        ->where('sections.0.products.0.id', $inStock->id));
});

test('the story takes its notes from the chosen story product, else the house bottle', function () {
    $house = Brand::factory()->house()->create();
    $menStory = sellable(['gender' => Gender::Men, 'notes_top' => ['ar' => ['هيل'], 'en' => ['Cardamom']], 'notes_heart' => null, 'notes_base' => null]);
    $womenHouse = sellable(['gender' => Gender::Women, 'notes_top' => ['ar' => ['ورد'], 'en' => ['Rose']]], brand: $house);
    section(HomeSectionType::NightStory, 1, ['settings' => ['chapters' => ['notes', 'shoulder'], 'story_products' => ['men' => $menStory->id, 'women' => null]]]);

    $this->get('/en')->assertInertia(fn (Assert $page) => $page
        ->where('sections.0.type', 'night_story')
        ->where('sections.0.chapters', ['shoulder', 'notes'])
        ->where('sections.0.notes.men.top', ['Cardamom'])
        ->where('sections.0.notes.men.heart', [])
        ->where('sections.0.notes.women.product.id', $womenHouse->id)
        ->where('sections.0.notes.women.top', ['Rose']));
});

test('the categories section lists men, women and unisex', function () {
    section(HomeSectionType::Categories, 1);

    $this->get('/en')->assertInertia(fn (Assert $page) => $page
        ->has('sections.0.items', 3)
        ->where('sections.0.items.0.href', url('/en/collections/men')));
});

test('the collection page lists the gender with the house line first', function () {
    $house = Brand::factory()->house()->create();
    $other = sellable(['gender' => Gender::Men, 'published_at' => now()]);
    $amoris = sellable(['gender' => Gender::Men, 'published_at' => now()->subYear()], brand: $house);
    sellable(['gender' => Gender::Women]);

    $this->get('/ar/collections/men')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('store/collection')
        ->where('gender', 'men')
        ->has('products.data', 2)
        ->where('products.data.0.id', $amoris->id)
        ->where('products.data.1.id', $other->id));

    $this->get('/ar/collections/kids')->assertNotFound();
});

test('when every pick has gone, the section falls back to the flags instead of disappearing', function () {
    $gone = sellable();
    $flagged = sellable(['is_bestseller' => true]);
    section(HomeSectionType::Bestsellers, 1, picks: [$gone]);
    $gone->update(['is_active' => false]);

    $this->get('/en')->assertInertia(fn (Assert $page) => $page
        ->has('sections.0.products', 1)
        ->where('sections.0.products.0.id', $flagged->id));
});

test('the pre-paint film script follows the hero intro and the experience settings', function () {
    $hero = section(HomeSectionType::Hero, 1, ['settings' => ['variant' => 'night', 'intro' => 'full']]);
    $script = 'document.documentElement.dataset.night';

    // full: the script decides between the S0 + full film and the short film for returning visitors
    $this->get('/ar')->assertSee($script, escape: false)->assertSee("seen || false ? 'film' : 'preload'", escape: false);

    // short: always the film from the hinge
    $hero->update(['settings' => ['variant' => 'night', 'intro' => 'short']]);
    $this->get('/ar')->assertSee("seen || true ? 'film' : 'preload'", escape: false);

    // off: no film at all
    $hero->update(['settings' => ['variant' => 'night', 'intro' => 'off']]);
    $this->get('/ar')->assertDontSee($script, escape: false);

    // the owner's intro switch and motion level win over the section
    $hero->update(['settings' => ['variant' => 'night', 'intro' => 'full']]);
    $experience = app(ExperienceSettings::class);
    $experience->enable_intro_animation = false;
    $experience->save();
    $this->get('/ar')->assertDontSee($script, escape: false);

    $experience->enable_intro_animation = true;
    $experience->motion_level = MotionLevel::Reduced;
    $experience->save();
    $this->get('/ar')->assertDontSee($script, escape: false);

    // the static hero has no film
    $experience->motion_level = MotionLevel::Full;
    $experience->save();
    $hero->update(['settings' => ['variant' => 'two_boxes', 'intro' => 'full']]);
    $this->get('/ar')->assertDontSee($script, escape: false);
});
