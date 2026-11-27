<?php

use App\Actions\Catalog\AdjustStock;
use App\Actions\Catalog\DeleteProduct;
use App\Domain\Auth\AdminPermission;
use App\Domain\Search\ArabicNormalizer;
use App\Enums\Concentration;
use App\Enums\Gender;
use App\Enums\StockMovementReason;
use App\Filament\Resources\Brands\Pages\ManageBrands;
use App\Filament\Resources\Products\Pages\CreateProduct;
use App\Filament\Resources\Products\Pages\EditProduct;
use App\Filament\Resources\Products\Pages\ListProducts;
use App\Filament\Resources\Products\Pages\ViewProduct;
use App\Filament\Resources\Products\RelationManagers\VariantsRelationManager;
use App\Models\Brand;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\StockMovement;
use Database\Seeders\PermissionSeeder;
use Filament\Actions\DeleteAction;
use Filament\Actions\Testing\TestAction;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Livewire\Features\SupportTesting\Testable;
use Livewire\Livewire;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
});

function variantsTable(Product $product, string $page = EditProduct::class): Testable
{
    return Livewire::test(VariantsRelationManager::class, ['ownerRecord' => $product, 'pageClass' => $page]);
}

test('the owner creates a product with AR/EN fields and notes lists, then three sizes with opening stock', function () {
    $this->actingAs(owner(), 'admin');
    $brand = Brand::factory()->create(['name' => ['ar' => 'دار الليل', 'en' => 'Night House']]);

    Livewire::test(CreateProduct::class)
        ->fillForm([
            'name' => ['ar' => 'عطر الليل', 'en' => 'Night Perfume'],
            'slug' => 'night-perfume',
            'brand_id' => $brand->id,
            'gender' => Gender::Men->value,
            'concentration' => Concentration::Edp->value,
            'description' => ['ar' => 'وصف', 'en' => 'Description'],
            'notes_top' => ['ar' => ['برغموت', 'ليمون'], 'en' => ['Bergamot', 'Lemon']],
            'notes_heart' => ['ar' => ['ورد'], 'en' => ['Rose']],
            'notes_base' => ['ar' => [], 'en' => []],
            'is_active' => true,
        ])
        ->call('create')
        ->assertHasNoFormErrors();

    $product = Product::query()->where('slug', 'night-perfume')->firstOrFail();

    expect($product->getTranslations('name'))->toBe(['ar' => 'عطر الليل', 'en' => 'Night Perfume'])
        ->and($product->notes_top)->toBe(['ar' => ['برغموت', 'ليمون'], 'en' => ['Bergamot', 'Lemon']])
        ->and($product->notes('heart', 'en'))->toBe(['Rose'])
        ->and($product->search_text)->toContain(ArabicNormalizer::normalize('برغموت'))
        ->and($product->search_text)->toContain(ArabicNormalizer::normalize('Night House'));

    foreach ([[30, 'NP-30', 45000, 4], [50, 'NP-50', 65000, 0], [100, 'NP-100', 95000, 12]] as [$size, $sku, $price, $opening]) {
        variantsTable($product)
            ->callAction(TestAction::make('create')->table(), [
                'size_ml' => $size, 'sku' => $sku, 'price' => $price, 'opening_stock' => $opening, 'is_active' => true,
            ])
            ->assertHasNoFormErrors();
    }

    $product->refresh();
    expect($product->variants()->pluck('stock', 'sku')->all())->toBe(['NP-30' => 4, 'NP-50' => 0, 'NP-100' => 12])
        ->and($product->price_from)->toBe(45000)
        ->and($product->in_stock)->toBeTrue()
        ->and(StockMovement::query()->whereIn('sku', ['NP-30', 'NP-100'])->pluck('delta', 'sku')->all())->toEqualCanonicalizing(['NP-30' => 4, 'NP-100' => 12])
        ->and(StockMovement::query()->where('sku', 'NP-50')->exists())->toBeFalse()
        ->and($product->search_text)->toContain(ArabicNormalizer::normalize('NP-100'));
});

test('the edit form loads and keeps the notes lists per locale', function () {
    $this->actingAs(owner(), 'admin');
    $product = Product::factory()->withNotes(['ar' => ['عود'], 'en' => ['Oud']], ['ar' => ['عنبر'], 'en' => ['Amber']], ['ar' => [], 'en' => []])->create();
    $before = $product->notes_top;

    Livewire::test(EditProduct::class, ['record' => $product->id])
        ->assertSchemaStateSet(['notes_top' => $before])
        ->fillForm(['notes_base' => ['ar' => ['مسك', 'عنبر'], 'en' => ['Musk', 'Amber']]])
        ->call('save')
        ->assertHasNoFormErrors();

    expect($product->refresh()->notes_base)->toBe(['ar' => ['مسك', 'عنبر'], 'en' => ['Musk', 'Amber']])
        ->and($product->notes_top)->toBe($before)
        ->and($product->search_text)->toContain(ArabicNormalizer::normalize('عنبر'));
});

test('product validation mirrors the database constraints', function () {
    $this->actingAs(owner(), 'admin');

    Livewire::test(CreateProduct::class)
        ->fillForm(['name' => ['ar' => '', 'en' => ''], 'slug' => 'Not A Slug', 'brand_id' => null])
        ->call('create')
        ->assertHasFormErrors(['name.ar' => 'required', 'name.en' => 'required', 'slug' => 'regex', 'brand_id' => 'required']);

    $product = Product::factory()->create();
    variantsTable($product)
        ->callAction(TestAction::make('create')->table(), ['size_ml' => 0, 'sku' => 'bad sku!', 'price' => 50000, 'compare_at_price' => 40000])
        ->assertHasFormErrors(['size_ml', 'sku', 'compare_at_price']);
});

test('stock is read-only on the size form and cannot be changed by posting it', function () {
    $this->actingAs(owner(), 'admin');
    $variant = ProductVariant::factory()->withStock(7)->create();

    variantsTable($variant->product)
        ->callAction(TestAction::make('edit')->table($variant), ['price' => 12000, 'stock' => 999])
        ->assertHasNoFormErrors();

    expect($variant->refresh()->stock)->toBe(7)->and($variant->price)->toBe(12000);
});

test('staff adjust stock from the read-only product page; every change is a ledger row', function () {
    $staff = staffWith(); // default staff: products.view + stock.update, not products.update
    $this->actingAs($staff, 'admin');
    $variant = ProductVariant::factory()->withStock(5)->create();

    $this->get(EditProduct::getUrl(['record' => $variant->product]))->assertForbidden();
    $this->get(ViewProduct::getUrl(['record' => $variant->product]))->assertOk();

    variantsTable($variant->product, ViewProduct::class)
        ->assertActionHidden(TestAction::make('create')->table())
        ->assertActionHidden(TestAction::make('edit')->table($variant))
        ->callAction(TestAction::make('adjustStock')->table($variant), ['delta' => -2, 'reason' => StockMovementReason::AdminAdjust->value, 'note' => 'تالف'])
        ->assertHasNoFormErrors()
        ->assertNotified();

    $movement = StockMovement::query()->latest('id')->firstOrFail();
    expect($variant->refresh()->stock)->toBe(3)
        ->and($movement->delta)->toBe(-2)
        ->and($movement->stock_after)->toBe(3)
        ->and($movement->reason)->toBe(StockMovementReason::AdminAdjust)
        ->and($movement->admin_id)->toBe($staff->id)
        ->and($movement->note)->toBe('تالف');
});

test('stock adjustment refuses going below zero, zero deltas, corrections without a note and order reasons', function () {
    $owner = owner();
    $this->actingAs($owner, 'admin');
    $variant = ProductVariant::factory()->withStock(2)->create();

    variantsTable($variant->product)
        ->callAction(TestAction::make('adjustStock')->table($variant), ['delta' => -3, 'reason' => StockMovementReason::Import->value])
        ->assertNotified(__('admin.stock.insufficient', ['stock' => 2]));
    expect($variant->refresh()->stock)->toBe(2);

    variantsTable($variant->product)
        ->callAction(TestAction::make('adjustStock')->table($variant), ['delta' => 0, 'reason' => StockMovementReason::Import->value])
        ->assertHasFormErrors(['delta']);

    variantsTable($variant->product)
        ->callAction(TestAction::make('adjustStock')->table($variant), ['delta' => 1, 'reason' => StockMovementReason::AdminAdjust->value, 'note' => ''])
        ->assertHasFormErrors(['note' => 'required']);

    variantsTable($variant->product)
        ->callAction(TestAction::make('adjustStock')->table($variant), ['delta' => 1, 'reason' => StockMovementReason::OrderCancelled->value])
        ->assertHasFormErrors(['reason']);

    expect(fn () => app(AdjustStock::class)($owner, $variant, 1, StockMovementReason::OrderPlaced))->toThrow(InvalidArgumentException::class);
    expect($variant->refresh()->stock)->toBe(2)->and(StockMovement::query()->where('variant_id', $variant->id)->count())->toBe(1);
});

test('staff without stock.update cannot adjust stock', function () {
    $staff = staffWith();
    $staff->roles()->detach();
    $staff->givePermissionTo(AdminPermission::ProductsView->value);
    $this->actingAs($staff->fresh(), 'admin');
    $variant = ProductVariant::factory()->withStock(5)->create();

    variantsTable($variant->product, ViewProduct::class)->assertActionHidden(TestAction::make('adjustStock')->table($variant));
    expect(fn () => app(AdjustStock::class)($staff->fresh(), $variant, 1, StockMovementReason::Import))->toThrow(AuthorizationException::class);
});

test('a product that was ordered cannot be deleted, only hidden', function () {
    $owner = owner();
    $this->actingAs($owner, 'admin');
    $ordered = ProductVariant::factory()->create();
    OrderItem::factory()->create(['product_id' => $ordered->product_id, 'variant_id' => $ordered->id]);
    $fresh = Product::factory()->create();

    Livewire::test(EditProduct::class, ['record' => $ordered->product_id])->assertActionHidden(DeleteAction::class);
    variantsTable($ordered->product)->assertActionHidden(TestAction::make('delete')->table($ordered));
    expect(fn () => app(DeleteProduct::class)($owner, $ordered->product))->toThrow(AuthorizationException::class);

    Livewire::test(EditProduct::class, ['record' => $fresh->id])->callAction(DeleteAction::class);
    expect(Product::query()->whereKey($fresh->id)->exists())->toBeFalse()
        ->and(Product::query()->whereKey($ordered->product_id)->exists())->toBeTrue();
});

test('bulk actions save each product so search_text stays correct', function () {
    $this->actingAs(owner(), 'admin');
    $old = Brand::factory()->create(['name' => ['ar' => 'قديم', 'en' => 'Oldhouse']]);
    $new = Brand::factory()->create(['name' => ['ar' => 'جديد', 'en' => 'Newhouse']]);
    $products = Product::factory()->count(2)->create(['brand_id' => $old->id, 'is_active' => true]);

    Livewire::test(ListProducts::class)
        ->selectTableRecords($products->pluck('id')->all())
        ->callAction(TestAction::make('changeBrand')->table()->bulk(), ['brand_id' => $new->id])
        ->assertNotified();

    foreach ($products as $product) {
        $product->refresh();
        expect($product->brand_id)->toBe($new->id)
            ->and($product->search_text)->toContain('newhouse')
            ->and($product->search_text)->not->toContain('oldhouse');
    }

    Livewire::test(ListProducts::class)
        ->selectTableRecords($products->pluck('id')->all())
        ->callAction(TestAction::make('hide')->table()->bulk());
    expect(Product::query()->whereKey($products->pluck('id'))->where('is_active', true)->count())->toBe(0);
});

test('renaming a brand from the brands table reindexes its products', function () {
    $this->actingAs(owner(), 'admin');
    $brand = Brand::factory()->create(['name' => ['ar' => 'قديم', 'en' => 'Oldhouse']]);
    $product = Product::factory()->create(['brand_id' => $brand->id]);

    Livewire::test(ManageBrands::class)
        ->callAction(TestAction::make('edit')->table($brand), ['name' => ['ar' => 'جديد', 'en' => 'Renamedhouse']])
        ->assertHasNoFormErrors();

    expect($product->refresh()->search_text)->toContain('renamedhouse')->not->toContain('oldhouse');
});

test('a brand with products cannot be deleted', function () {
    $this->actingAs(owner(), 'admin');
    $used = Product::factory()->create()->brand;
    $unused = Brand::factory()->create();

    Livewire::test(ManageBrands::class)
        ->assertActionHidden(TestAction::make('delete')->table($used))
        ->callAction(TestAction::make('delete')->table($unused));

    expect(Brand::query()->whereKey($unused->id)->exists())->toBeFalse();
});

test('product images go to the private disk, preview through the public thumb, and oversize images are refused', function () {
    Storage::fake('media');
    Storage::fake('public');
    $this->actingAs(owner(), 'admin');
    $product = Product::factory()->create();

    Livewire::test(EditProduct::class, ['record' => $product->id])
        ->fillForm(['gallery' => [UploadedFile::fake()->image('a.jpg', 7000, 100)]])
        ->call('save')
        ->assertHasFormErrors(['gallery']);
    expect($product->refresh()->getMedia('gallery'))->toBeEmpty();

    Livewire::test(EditProduct::class, ['record' => $product->id])
        ->fillForm(['gallery' => [UploadedFile::fake()->image('bottle.jpg', 800, 1200)]])
        ->call('save')
        ->assertHasNoFormErrors();

    $media = $product->refresh()->getFirstMedia('gallery');
    expect($media)->not->toBeNull()
        ->and($media->disk)->toBe('media')
        ->and($media->hasGeneratedConversion('thumb'))->toBeTrue()
        ->and($media->getPath())->toContain($media->uuid)
        ->and($media->getUrl('thumb'))->toContain($media->uuid.'/conversions/');
});

// Demo prep 2026-11-27: the brand picker searched the slug only, so the brand's Arabic (or English)
// name found nothing («لا توجد خيارات تطابق بحثك») in the product form.
test('the product form brand picker finds a brand by its Arabic or English name', function () {
    $this->actingAs(owner(), 'admin');
    $noor = Brand::factory()->create(['slug' => 'noor-parfums', 'name' => ['ar' => 'نور للعطور', 'en' => 'Noor Parfums']]);
    Brand::factory()->create(['slug' => 'dar-al-oud', 'name' => ['ar' => 'دار العود', 'en' => 'Dar Al Oud']]);

    $search = fn (string $term): array => collect(Livewire::test(CreateProduct::class)
        ->instance()
        ->callSchemaComponentMethod('form.brand_id', 'getSearchResultsForJs', ['search' => $term]))
        ->pluck('value')
        ->map(fn (mixed $id): int => (int) $id)
        ->all();

    expect($search('نور'))->toBe([$noor->id])
        ->and($search('noor'))->toBe([$noor->id])
        ->and($search('parfums'))->toBe([$noor->id]);
});
